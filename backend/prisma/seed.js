const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

const SYSTEM_TEMPLATES = [
  {
    name: 'Student Workflow',
    category: 'STUDENT',
    description: 'Guided, lightweight SDLC workflow tailored for student projects and academic teams.',
    stages: [
      {
        name: 'Idea',
        description: 'Frame the problem you want to solve and who benefits from it.',
        guidance: 'Write a concise problem statement and verify your scope fits the term timeline.',
        checklist: ['Define target users', 'State core problem', 'List 3 must-have features'],
        requiresGate: false,
      },
      {
        name: 'Requirements',
        description: 'Capture functional and non-functional requirements clearly.',
        guidance: 'Separate essential MVP requirements from nice-to-have stretch goals.',
        checklist: ['Write user stories', 'Document constraints', 'Agree on MVP scope'],
        requiresGate: false,
      },
      {
        name: 'Development',
        description: 'Implement the application incrementally using version control.',
        guidance: 'Keep commits small and descriptive, and update task status as you build.',
        checklist: ['Set up repository structure', 'Build core features', 'Connect frontend & backend'],
        requiresGate: false,
      },
      {
        name: 'Testing',
        description: 'Verify core flows and fix critical bugs before demo day.',
        guidance: 'Write automated checks for core logic and walk through the full demo script.',
        checklist: ['Test happy paths', 'Check edge cases & errors', 'Resolve blocker bugs'],
        requiresGate: false,
      },
      {
        name: 'Demonstration',
        description: 'Present the working solution, architecture, and lessons learned.',
        guidance: 'Prepare a clean README, architecture summary, and live walkthrough plan.',
        checklist: ['Update README', 'Record screenshots/demo flow', 'Complete team retrospective'],
        requiresGate: false,
      },
    ],
  },
  {
    name: 'Startup Workflow',
    category: 'STARTUP',
    description: 'Fast-moving yet disciplined workflow with design, code review, and deployment gates.',
    stages: [
      {
        name: 'Idea',
        description: 'Validate customer pain point and business impact.',
        guidance: 'Align on success metrics before committing engineering sprints.',
        checklist: ['Validate user problem', 'Define success KPI', 'Estimate effort'],
        requiresGate: false,
      },
      {
        name: 'Requirements',
        description: 'Turn the validated idea into scoped specs and acceptance criteria.',
        guidance: 'Document API contracts, permissions, and key edge cases early.',
        checklist: ['Write PRD/spec', 'Define acceptance criteria', 'Confirm RBAC rules'],
        requiresGate: true,
      },
      {
        name: 'Design',
        description: 'Create architecture diagrams, database schema, and key ADRs.',
        guidance: 'Have you documented the key architectural decisions before moving to development?',
        checklist: ['Draft schema & API design', 'Write initial ADR', 'Review UI flows'],
        requiresGate: true,
      },
      {
        name: 'Development',
        description: 'Deliver production code in small, reviewable vertical slices.',
        guidance: 'Keep ForgePath tasks synced with active blockers and realistic due dates.',
        checklist: ['Implement API endpoints', 'Build UI modules', 'Integrate real-time updates'],
        requiresGate: false,
      },
      {
        name: 'Code Review',
        description: 'Peer-review pull requests for correctness, readability, and security.',
        guidance: 'Verify authorization is enforced on the backend and inputs are validated.',
        checklist: ['PR peer review complete', 'Security & RBAC check', 'Remove dead code'],
        requiresGate: true,
      },
      {
        name: 'Testing',
        description: 'Run automated unit, integration, and regression checks.',
        guidance: 'Confirm CI passes cleanly before promoting the release candidate.',
        checklist: ['Unit tests green', 'API integration tests green', 'Manual QA sign-off'],
        requiresGate: true,
      },
      {
        name: 'Deployment',
        description: 'Publish the release with changelog notes and rollback readiness.',
        guidance: 'Verify health checks, environment variables, and smoke test in production.',
        checklist: ['Publish release notes', 'Deploy services', 'Run post-deploy smoke test'],
        requiresGate: true,
      },
    ],
  },
  {
    name: 'Enterprise Workflow',
    category: 'ENTERPRISE',
    description: 'Comprehensive governance workflow with formal approval, security, QA, UAT, and monitoring.',
    stages: [
      {
        name: 'Idea',
        description: 'Capture strategic proposal and business case.',
        guidance: 'Quantify expected ROI and operational impact.',
        checklist: ['Draft business case', 'Identify stakeholders'],
        requiresGate: false,
      },
      {
        name: 'Approval',
        description: 'Executive and budget sign-off prior to staffing.',
        guidance: 'Ensure compliance and staffing commitments are formally documented.',
        checklist: ['Steering committee review', 'Budget approval'],
        requiresGate: true,
      },
      {
        name: 'Requirements',
        description: 'Formal SRS, SLAs, and compliance requirements.',
        guidance: 'Link every requirement to an acceptance test strategy.',
        checklist: ['Complete SRS', 'Define SLAs', 'Data privacy review'],
        requiresGate: true,
      },
      {
        name: 'Architecture',
        description: 'System topology, ADRs, capacity plan, and threat model.',
        guidance: 'Review scalability, observability, and disaster recovery plans.',
        checklist: ['Architecture diagram', 'ADR sign-off', 'Capacity estimation'],
        requiresGate: true,
      },
      {
        name: 'Security Review',
        description: 'Threat modeling, RBAC audit, and dependency scanning.',
        guidance: 'Resolve all critical/high vulnerabilities prior to code freeze.',
        checklist: ['Threat model reviewed', 'Auth/RBAC verified', 'Secrets policy confirmed'],
        requiresGate: true,
      },
      {
        name: 'Development',
        description: 'Sprint-based implementation with full auditability.',
        guidance: 'Maintain traceability between tasks, PRs, and architectural decisions.',
        checklist: ['Core services built', 'Peer reviews complete', 'Unit coverage met'],
        requiresGate: false,
      },
      {
        name: 'Quality Assurance',
        description: 'Automated regression, load, and integration testing.',
        guidance: 'Execute performance benchmarks against stated SLAs.',
        checklist: ['Regression suite green', 'Load test completed', 'Zero Sev-1 bugs'],
        requiresGate: true,
      },
      {
        name: 'User Acceptance Testing',
        description: 'Stakeholder validation against business scenarios.',
        guidance: 'Obtain explicit sign-off before scheduling release window.',
        checklist: ['UAT scripts passed', 'Stakeholder sign-off'],
        requiresGate: true,
      },
      {
        name: 'Release',
        description: 'Controlled rollout with runbooks and rollback plan.',
        guidance: 'Follow change advisory procedures and verify release notes.',
        checklist: ['Runbook verified', 'Production rollout', 'Stakeholders notified'],
        requiresGate: true,
      },
      {
        name: 'Monitoring',
        description: 'Post-release observability, alerts, and incident readiness.',
        guidance: 'Track SLO metrics and schedule post-release retrospective.',
        checklist: ['Dashboards active', 'Alerts tuned', 'Post-release retro'],
        requiresGate: false,
      },
    ],
  },
]

async function main() {
  console.log('Seeding DevForge database...')

  // 1. Seed system ForgePath workflow templates idempotently
  const templates = {}
  for (const tpl of SYSTEM_TEMPLATES) {
    let existing = await prisma.workflowTemplate.findFirst({
      where: { name: tpl.name, isSystem: true },
      include: { stages: true },
    })
    if (!existing) {
      existing = await prisma.workflowTemplate.create({
        data: {
          name: tpl.name,
          category: tpl.category,
          description: tpl.description,
          isSystem: true,
          stages: {
            create: tpl.stages.map((s, idx) => ({
              order: idx + 1,
              name: s.name,
              description: s.description,
              guidance: s.guidance,
              checklist: s.checklist,
              requiresGate: s.requiresGate,
            })),
          },
        },
        include: { stages: { orderBy: { order: 'asc' } } },
      })
    }
    templates[tpl.category] = existing
  }

  // 2. Seed demo organization if missing
  let org = await prisma.organization.findUnique({ where: { slug: 'acme-engineering' } })
  if (org) {
    console.log('Demo organization already exists — skipping demo records.')
    return
  }

  org = await prisma.organization.create({
    data: {
      name: 'Acme Engineering',
      slug: 'acme-engineering',
      description: 'Reference organization demonstrating DevForge workflows, teams, and AI knowledge.',
    },
  })

  const demoPassword = await bcrypt.hash('DevForge123!', 10)
  const usersData = [
    { name: 'Aisha Khan', email: 'owner@devforge.dev', role: 'ORG_OWNER', title: 'VP of Engineering' },
    { name: 'Marcus Chen', email: 'manager@devforge.dev', role: 'PROJECT_MANAGER', title: 'Engineering Manager' },
    { name: 'Priya Nair', email: 'lead@devforge.dev', role: 'TEAM_LEAD', title: 'Platform Tech Lead' },
    { name: 'Devon Brooks', email: 'dev@devforge.dev', role: 'DEVELOPER', title: 'Full-Stack Developer' },
    { name: 'Sara Patel', email: 'student@devforge.dev', role: 'STUDENT', title: 'CS Capstone Student' },
  ]

  const users = {}
  for (const u of usersData) {
    users[u.role] = await prisma.user.create({
      data: { ...u, passwordHash: demoPassword, organizationId: org.id },
    })
  }

  const platformTeam = await prisma.team.create({
    data: {
      name: 'Platform Core',
      description: 'Owns APIs, ForgePath engine, and cloud infrastructure.',
      organizationId: org.id,
      leadId: users.TEAM_LEAD.id,
      members: {
        create: [
          { userId: users.ORG_OWNER.id },
          { userId: users.PROJECT_MANAGER.id },
          { userId: users.TEAM_LEAD.id },
          { userId: users.DEVELOPER.id },
        ],
      },
    },
  })

  const labTeam = await prisma.team.create({
    data: {
      name: 'University Lab',
      description: 'Capstone cohort following the guided Student ForgePath.',
      organizationId: org.id,
      leadId: users.PROJECT_MANAGER.id,
      members: {
        create: [{ userId: users.PROJECT_MANAGER.id }, { userId: users.STUDENT.id }],
      },
    },
  })

  const now = new Date()
  const days = (offset) => new Date(now.getTime() + offset * 24 * 60 * 60 * 1000)

  // Project 1: E-Commerce Platform (Startup Workflow)
  const startupTpl = templates.STARTUP
  const ecom = await prisma.project.create({
    data: {
      name: 'E-Commerce Platform',
      key: 'ECOM',
      description: 'Next-generation storefront with checkout, inventory sync, and analytics.',
      status: 'ACTIVE',
      deadline: days(18),
      organizationId: org.id,
      teamId: platformTeam.id,
      managerId: users.PROJECT_MANAGER.id,
      workflowTemplateId: startupTpl.id,
      stages: {
        create: startupTpl.stages.map((st, idx) => ({
          order: st.order,
          name: st.name,
          description: st.description,
          guidance: st.guidance,
          checklist: st.checklist,
          completedItems: idx < 3 ? st.checklist : idx === 3 ? [st.checklist[0]] : [],
          status: idx < 3 ? 'COMPLETED' : idx === 3 ? 'IN_PROGRESS' : 'UPCOMING',
          startedAt: idx <= 3 ? days(-20 + idx * 5) : null,
          completedAt: idx < 3 ? days(-16 + idx * 5) : null,
          notes: idx === 2 ? 'Adopted PostgreSQL + Prisma with JWT RBAC middleware.' : null,
        })),
      },
    },
    include: { stages: { orderBy: { order: 'asc' } } },
  })

  await prisma.task.createMany({
    data: [
      {
        title: 'Implement JWT auth and refresh flow',
        description: 'Secure login, register, and role guard middleware.',
        status: 'DONE',
        priority: 'HIGH',
        dueDate: days(-6),
        completedAt: days(-7),
        projectId: ecom.id,
        stageId: ecom.stages[3].id,
        assigneeId: users.DEVELOPER.id,
        createdById: users.TEAM_LEAD.id,
      },
      {
        title: 'Fix payment webhook idempotency',
        description: 'Stripe webhook occasionally replays duplicate order events.',
        status: 'BLOCKED',
        priority: 'CRITICAL',
        dueDate: days(-2),
        blockerNote: 'Waiting on sandbox signing secret rotation from FinOps.',
        projectId: ecom.id,
        stageId: ecom.stages[3].id,
        assigneeId: users.TEAM_LEAD.id,
        createdById: users.PROJECT_MANAGER.id,
      },
      {
        title: 'Build checkout summary UI',
        description: 'Show subtotal, tax, and delivery options.',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        dueDate: days(1),
        projectId: ecom.id,
        stageId: ecom.stages[3].id,
        assigneeId: users.DEVELOPER.id,
        createdById: users.TEAM_LEAD.id,
      },
      {
        title: 'Draft integration test suite for cart API',
        description: 'Cover add/remove/checkout happy and error paths.',
        status: 'TODO',
        priority: 'MEDIUM',
        dueDate: days(5),
        projectId: ecom.id,
        stageId: ecom.stages[5].id,
        assigneeId: users.DEVELOPER.id,
        createdById: users.TEAM_LEAD.id,
      },
    ],
  })

  await prisma.document.createMany({
    data: [
      {
        title: 'E-Commerce MVP Requirements',
        type: 'REQUIREMENT',
        content: 'Users can browse catalog, manage cart, complete checkout, and track order fulfillment. RBAC separates admins, managers, and support staff.',
        organizationId: org.id,
        projectId: ecom.id,
        authorId: users.PROJECT_MANAGER.id,
      },
      {
        title: 'ADR-001: PostgreSQL for Transactional Orders',
        type: 'ADR',
        content: 'Decision: Use PostgreSQL with Prisma ORM for ACID compliance on inventory and checkout transactions. Status: Accepted.',
        organizationId: org.id,
        projectId: ecom.id,
        authorId: users.TEAM_LEAD.id,
      },
    ],
  })

  await prisma.release.create({
    data: {
      version: 'v0.9.0-beta',
      title: 'Internal Staging Beta',
      notes: 'Includes authentication, catalog browsing, and cart management. Payment webhook fix pending.',
      status: 'READY',
      targetDate: days(6),
      projectId: ecom.id,
    },
  })

  await prisma.meeting.create({
    data: {
      title: 'Sprint 4 Mid-Cycle Check-in',
      agenda: 'Review webhook blocker, finalize checkout UI, confirm beta QA checklist.',
      notes: 'Priya will follow up on FinOps webhook credentials by end of day.',
      scheduledAt: days(1),
      durationMin: 45,
      projectId: ecom.id,
      organizerId: users.PROJECT_MANAGER.id,
    },
  })

  await prisma.message.createMany({
    data: [
      {
        content: 'Authentication module is merged and all unit tests are green!',
        projectId: ecom.id,
        senderId: users.DEVELOPER.id,
      },
      {
        content: 'Great work Devon. Heads up: payment webhook idempotency is blocked on the new signing key.',
        projectId: ecom.id,
        senderId: users.TEAM_LEAD.id,
      },
    ],
  })

  // Project 2: Campus Study Buddy (Student Workflow)
  const studentTpl = templates.STUDENT
  const campus = await prisma.project.create({
    data: {
      name: 'Campus Study Buddy',
      key: 'CSB',
      description: 'Student capstone matching peers into study groups by course and schedule.',
      status: 'ACTIVE',
      deadline: days(30),
      organizationId: org.id,
      teamId: labTeam.id,
      managerId: users.PROJECT_MANAGER.id,
      workflowTemplateId: studentTpl.id,
      stages: {
        create: studentTpl.stages.map((st, idx) => ({
          order: st.order,
          name: st.name,
          description: st.description,
          guidance: st.guidance,
          checklist: st.checklist,
          completedItems: idx < 2 ? st.checklist : [],
          status: idx < 2 ? 'COMPLETED' : idx === 2 ? 'IN_PROGRESS' : 'UPCOMING',
          startedAt: idx <= 2 ? days(-12 + idx * 4) : null,
          completedAt: idx < 2 ? days(-9 + idx * 4) : null,
        })),
      },
    },
    include: { stages: { orderBy: { order: 'asc' } } },
  })

  await prisma.task.createMany({
    data: [
      {
        title: 'Create course tag selector UI',
        description: 'Let students pick courses and availability slots.',
        status: 'IN_PROGRESS',
        priority: 'MEDIUM',
        dueDate: days(4),
        projectId: campus.id,
        stageId: campus.stages[2].id,
        assigneeId: users.STUDENT.id,
        createdById: users.PROJECT_MANAGER.id,
      },
      {
        title: 'Write study group matching spec',
        description: 'Document how overlap scoring ranks study group matches.',
        status: 'DONE',
        priority: 'HIGH',
        dueDate: days(-3),
        completedAt: days(-4),
        projectId: campus.id,
        stageId: campus.stages[1].id,
        assigneeId: users.STUDENT.id,
        createdById: users.PROJECT_MANAGER.id,
      },
    ],
  })

  await prisma.document.create({
    data: {
      title: 'Capstone Scope & Requirements',
      type: 'REQUIREMENT',
      content: 'Students sign in, add enrolled courses, and get matched with compatible study groups.',
      organizationId: org.id,
      projectId: campus.id,
      authorId: users.STUDENT.id,
    },
  })

  // Ideas
  await prisma.idea.createMany({
    data: [
      {
        title: 'Automated PR Risk Analyzer',
        problemStatement: 'Large pull requests occasionally bypass architecture review and introduce regressions.',
        proposedSolution: 'Score PRs against ADR notes and ForgePath stage checklists automatically.',
        status: 'APPROVED',
        reviewNote: 'Strong fit for Q1 roadmap — ready to convert to a project.',
        organizationId: org.id,
        authorId: users.DEVELOPER.id,
        reviewedById: users.PROJECT_MANAGER.id,
      },
      {
        title: 'Onboarding Quest Mode for Interns',
        problemStatement: 'New interns take weeks to learn which engineering artifacts belong in each SDLC stage.',
        proposedSolution: 'Provide interactive guided walkthroughs inside the Student ForgePath template.',
        status: 'UNDER_REVIEW',
        organizationId: org.id,
        authorId: users.STUDENT.id,
      },
    ],
  })

  await prisma.activityLog.createMany({
    data: [
      {
        action: 'PROJECT_CREATED',
        entityType: 'PROJECT',
        entityId: ecom.id,
        summary: 'Marcus Chen initialized E-Commerce Platform with Startup Workflow',
        organizationId: org.id,
        projectId: ecom.id,
        actorId: users.PROJECT_MANAGER.id,
      },
      {
        action: 'DOCUMENT_CREATED',
        entityType: 'DOCUMENT',
        summary: 'Priya Nair recorded ADR-001: PostgreSQL for Transactional Orders',
        organizationId: org.id,
        projectId: ecom.id,
        actorId: users.TEAM_LEAD.id,
      },
      {
        action: 'IDEA_REVIEWED',
        entityType: 'IDEA',
        summary: 'Marcus Chen approved idea "Automated PR Risk Analyzer"',
        organizationId: org.id,
        actorId: users.PROJECT_MANAGER.id,
      },
    ],
  })

  console.log('Seed complete! Demo login password for all accounts: DevForge123!')
  console.log('Accounts: owner@devforge.dev, manager@devforge.dev, lead@devforge.dev, dev@devforge.dev, student@devforge.dev')
}

main()
  .catch((err) => {
    console.error('Seed error:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
