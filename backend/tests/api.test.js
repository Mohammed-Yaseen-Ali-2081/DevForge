const request = require('supertest')
const app = require('../src/app')
const prisma = require('../src/config/prisma')

describe('DevForge Backend API Integration Tests', () => {
  const uniqueSuffix = Date.now()
  let ownerToken
  let studentToken
  let ownerOrgId
  let studentId
  let startupTemplateId
  let projectId
  let stageId
  let taskId
  let ideaId

  afterAll(async () => {
    // Clean up test organization so demo DB remains spotless
    if (ownerOrgId) {
      await prisma.organization.delete({ where: { id: ownerOrgId } }).catch(() => {})
    }
    await prisma.$disconnect()
  })

  it('GET /health returns ok status', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
    expect(res.body.service).toBe('devforge-backend')
  })

  it('POST /api/auth/register creates a new organization and ORG_OWNER user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        organizationName: `TestForge Org ${uniqueSuffix}`,
        name: 'Test Owner',
        email: `owner-${uniqueSuffix}@testforge.dev`,
        password: 'StrongPassword123',
      })

    expect(res.status).toBe(201)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user.role).toBe('ORG_OWNER')
    ownerToken = res.body.token
    ownerOrgId = res.body.user.organizationId
  })

  it('POST /api/auth/login rejects wrong password and succeeds with valid password', async () => {
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: `owner-${uniqueSuffix}@testforge.dev`, password: 'wrong' })
    expect(bad.status).toBe(401)

    const good = await request(app)
      .post('/api/auth/login')
      .send({ email: `owner-${uniqueSuffix}@testforge.dev`, password: 'StrongPassword123' })
    expect(good.status).toBe(200)
    expect(good.body.token).toBeTruthy()
  })

  it('protects authenticated routes against missing or invalid JWT', async () => {
    const missing = await request(app).get('/api/projects')
    expect(missing.status).toBe(401)

    const invalid = await request(app)
      .get('/api/projects')
      .set('Authorization', 'Bearer not-a-real-jwt')
    expect(invalid.status).toBe(401)
  })

  it('adds a STUDENT member and enforces backend RBAC restrictions', async () => {
    const addRes = await request(app)
      .post('/api/org/members')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Test Student',
        email: `student-${uniqueSuffix}@testforge.dev`,
        password: 'StudentPassword123',
        role: 'STUDENT',
      })
    expect(addRes.status).toBe(201)
    studentId = addRes.body.member.id

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: `student-${uniqueSuffix}@testforge.dev`, password: 'StudentPassword123' })
    studentToken = loginRes.body.token

    // STUDENT must NOT be able to create custom workflow templates or projects
    const deniedWorkflow = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        name: 'Unauthorized Workflow',
        stages: [
          { name: 'One', description: 'First', guidance: 'Do first' },
          { name: 'Two', description: 'Second', guidance: 'Do second' },
        ],
      })
    expect(deniedWorkflow.status).toBe(403)

    const deniedProject = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ name: 'Blocked Project' })
    expect(deniedProject.status).toBe(403)
  })

  it('lists system ForgePath templates and creates a custom workflow template as ORG_OWNER', async () => {
    const listRes = await request(app)
      .get('/api/workflows')
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(listRes.status).toBe(200)
    const startup = listRes.body.templates.find((t) => t.category === 'STARTUP' && t.isSystem)
    expect(startup).toBeTruthy()
    startupTemplateId = startup.id

    const customRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Custom Agile Flow',
        category: 'CUSTOM',
        description: 'Custom test template',
        stages: [
          { name: 'Discover', description: 'Explore problem', guidance: 'Talk to users' },
          { name: 'Build', description: 'Ship code', guidance: 'Keep PRs small' },
          { name: 'Verify', description: 'QA and release', guidance: 'Check monitoring' },
        ],
      })
    expect(customRes.status).toBe(201)
    expect(customRes.body.template.stages).toHaveLength(3)
  })

  it('creates a project with ForgePath stages, updates stage progress, and computes score', async () => {
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'API Test Workspace',
        description: 'Full lifecycle integration test project',
        workflowTemplateId: startupTemplateId,
      })

    expect(createRes.status).toBe(201)
    expect(createRes.body.project.stages.length).toBeGreaterThanOrEqual(5)
    projectId = createRes.body.project.id
    stageId = createRes.body.project.stages[0].id

    const stageRes = await request(app)
      .patch(`/api/projects/${projectId}/stages/${stageId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'COMPLETED', notes: 'Completed initial discovery' })
    expect(stageRes.status).toBe(200)
    expect(stageRes.body.stage.status).toBe('COMPLETED')

    // Verify next stage auto-started
    const detail = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(detail.body.project.stages[1].status).toBe('IN_PROGRESS')
    expect(detail.body.project.engineeringScore.score).toBeGreaterThan(0)
  })

  it('supports task lifecycle, docs, releases, meetings, and chat', async () => {
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        projectId,
        stageId,
        assigneeId: studentId,
        title: 'Write API spec',
        priority: 'HIGH',
        dueDate: '2026-12-20',
      })
    expect(taskRes.status).toBe(201)
    taskId = taskRes.body.task.id

    // Assigned student CAN update their own task
    const studentUpdate = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'DONE' })
    expect(studentUpdate.status).toBe(200)
    expect(studentUpdate.body.task.status).toBe('DONE')

    const docRes = await request(app)
      .post(`/api/projects/${projectId}/documents`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'ADR-001: Auth Strategy',
        type: 'ADR',
        content: 'Use stateless JWT tokens with backend RBAC enforcement.',
      })
    expect(docRes.status).toBe(201)

    const relRes = await request(app)
      .post(`/api/projects/${projectId}/releases`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ version: 'v1.0.0', title: 'Initial Release', notes: 'First GA build', status: 'PLANNED' })
    expect(relRes.status).toBe(201)

    const meetRes = await request(app)
      .post(`/api/projects/${projectId}/meetings`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Sprint Kickoff',
        agenda: 'Align on deliverables',
        scheduledAt: new Date().toISOString(),
        durationMin: 30,
      })
    expect(meetRes.status).toBe(201)

    const msgRes = await request(app)
      .post(`/api/projects/${projectId}/messages`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ content: 'API spec is completed!' })
    expect(msgRes.status).toBe(201)
  })

  it('runs the Ideas -> Review -> Approve -> Convert to Project workflow', async () => {
    const submitRes = await request(app)
      .post('/api/ideas')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Smart Release Checklist',
        problemStatement: 'Release steps are easy to forget when shipping under deadline pressure.',
        proposedSolution: 'Generate automated pre-release checklists from ForgePath stage states.',
      })
    expect(submitRes.status).toBe(201)
    ideaId = submitRes.body.idea.id

    // Student cannot approve ideas
    const studentReview = await request(app)
      .patch(`/api/ideas/${ideaId}/review`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'APPROVED' })
    expect(studentReview.status).toBe(403)

    // Owner approves and converts
    const approveRes = await request(app)
      .patch(`/api/ideas/${ideaId}/review`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'APPROVED', reviewNote: 'Approved for next quarter' })
    expect(approveRes.status).toBe(200)

    const convertRes = await request(app)
      .post(`/api/ideas/${ideaId}/convert`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ workflowTemplateId: startupTemplateId })
    expect(convertRes.status).toBe(201)
    expect(convertRes.body.idea.status).toBe('CONVERTED')
    expect(convertRes.body.project.id).toBeTruthy()
  })

  it('returns dashboard summary, alerts, and AI assistant response', async () => {
    const dash = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(dash.status).toBe(200)
    expect(dash.body.stats.projects).toBe(2)
    expect(dash.body.maturity.averageScore).toBeGreaterThan(0)

    const alerts = await request(app)
      .get('/api/dashboard/alerts')
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(alerts.status).toBe(200)
    expect(typeof alerts.body.totalCount).toBe('number')

    const ai = await request(app)
      .post('/api/assistant/query')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ query: 'What architectural decisions were made for API Test Workspace?' })
    expect(ai.status).toBe(200)
    expect(ai.body.answer).toBeTruthy()
    expect(ai.body.sources.length).toBeGreaterThan(0)
  })
})
