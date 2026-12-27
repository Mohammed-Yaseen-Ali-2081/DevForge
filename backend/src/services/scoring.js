const MATURITY_TIERS = [
  { min: 85, label: 'Optimizing', color: 'emerald' },
  { min: 70, label: 'Managed', color: 'blue' },
  { min: 55, label: 'Defined', color: 'cyan' },
  { min: 35, label: 'Developing', color: 'amber' },
  { min: 0, label: 'Initial', color: 'rose' },
]

function getMaturityTier(score) {
  return MATURITY_TIERS.find((tier) => score >= tier.min) || MATURITY_TIERS[MATURITY_TIERS.length - 1]
}

/**
 * Computes the DevForge Engineering Score (0-100) for a project:
 * - Workflow stage completion: 35%
 * - Task delivery rate:        25%
 * - Deadline adherence:        20%
 * - Engineering docs & ADRs:   20%
 */
function calculateProjectScore(project, now = new Date()) {
  const stages = project.stages || []
  const tasks = project.tasks || []
  const documents = project.documents || []

  // 1. Workflow completion (35%)
  let workflowPct = 0
  if (stages.length > 0) {
    const stageUnits = stages.reduce((sum, stage) => {
      if (stage.status === 'COMPLETED') return sum + 1
      if (stage.status === 'IN_PROGRESS') {
        const total = stage.checklist?.length || 0
        const done = stage.completedItems?.length || 0
        return sum + (total > 0 ? Math.min(0.85, 0.25 + (done / total) * 0.6) : 0.4)
      }
      if (stage.status === 'BLOCKED') return sum + 0.15
      return sum
    }, 0)
    workflowPct = Math.round((stageUnits / stages.length) * 100)
  }

  // 2. Task delivery (25%)
  let deliveryPct = 100
  if (tasks.length > 0) {
    const doneCount = tasks.filter((t) => t.status === 'DONE').length
    const reviewCount = tasks.filter((t) => t.status === 'IN_REVIEW').length
    const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length
    const weighted = doneCount + reviewCount * 0.75 + inProgressCount * 0.4
    deliveryPct = Math.round((weighted / tasks.length) * 100)
  }

  // 3. Deadline adherence (20%)
  const dueTasks = tasks.filter((t) => t.dueDate)
  const overdueTasks = dueTasks.filter(
    (t) => t.status !== 'DONE' && new Date(t.dueDate).getTime() < now.getTime(),
  )
  const lateCompletedTasks = dueTasks.filter(
    (t) =>
      t.status === 'DONE' &&
      t.completedAt &&
      new Date(t.completedAt).getTime() > new Date(t.dueDate).getTime(),
  )
  let deadlinePct = 100
  if (dueTasks.length > 0) {
    const penalty = overdueTasks.length * 1 + lateCompletedTasks.length * 0.4
    deadlinePct = Math.max(0, Math.round(((dueTasks.length - penalty) / dueTasks.length) * 100))
  }

  // 4. Documentation & ADR coverage (20%)
  const docTypes = new Set(documents.map((d) => d.type))
  const hasReq = docTypes.has('REQUIREMENT')
  const hasArchOrAdr = docTypes.has('ARCHITECTURE') || docTypes.has('ADR')
  let docsPct = 0
  if (documents.length > 0) {
    docsPct = Math.min(
      100,
      Math.round(
        (Math.min(documents.length, 4) / 4) * 50 + (hasReq ? 25 : 0) + (hasArchOrAdr ? 25 : 0),
      ),
    )
  }

  const score = Math.round(
    workflowPct * 0.35 + deliveryPct * 0.25 + deadlinePct * 0.2 + docsPct * 0.2,
  )

  const blockedStages = stages.filter((s) => s.status === 'BLOCKED')
  const blockedTasks = tasks.filter((t) => t.status === 'BLOCKED')
  const tier = getMaturityTier(score)

  const recommendations = []
  if (!hasReq) recommendations.push('Add a Requirements document to anchor project scope.')
  if (!hasArchOrAdr) {
    recommendations.push('Record at least one Architecture or ADR document before heavy implementation.')
  }
  if (blockedStages.length > 0) {
    recommendations.push(`Resolve ${blockedStages.length} blocked ForgePath stage(s).`)
  }
  if (blockedTasks.length > 0) {
    recommendations.push(`Unblock ${blockedTasks.length} task(s) currently marked as BLOCKED.`)
  }
  if (overdueTasks.length > 0) {
    recommendations.push(`Address ${overdueTasks.length} overdue task(s) to recover deadline adherence.`)
  }
  if (recommendations.length === 0) {
    recommendations.push('Engineering process is healthy — continue completing upcoming stage checklists.')
  }

  return {
    score,
    maturity: tier.label,
    maturityColor: tier.color,
    breakdown: {
      workflow: workflowPct,
      delivery: deliveryPct,
      deadlines: deadlinePct,
      documentation: docsPct,
    },
    weights: {
      workflow: 35,
      delivery: 25,
      deadlines: 20,
      documentation: 20,
    },
    counts: {
      totalStages: stages.length,
      completedStages: stages.filter((s) => s.status === 'COMPLETED').length,
      blockedStages: blockedStages.length,
      totalTasks: tasks.length,
      doneTasks: tasks.filter((t) => t.status === 'DONE').length,
      blockedTasks: blockedTasks.length,
      overdueTasks: overdueTasks.length,
      documents: documents.length,
    },
    recommendations,
  }
}

function calculateOrgMaturity(projectScores) {
  if (!projectScores.length) {
    return {
      averageScore: 0,
      maturity: 'Initial',
      maturityColor: 'rose',
      breakdown: { workflow: 0, delivery: 0, deadlines: 0, documentation: 0 },
    }
  }

  const avg = (fn) =>
    Math.round(projectScores.reduce((sum, p) => sum + fn(p), 0) / projectScores.length)

  const averageScore = avg((p) => p.score)
  const tier = getMaturityTier(averageScore)

  return {
    averageScore,
    maturity: tier.label,
    maturityColor: tier.color,
    breakdown: {
      workflow: avg((p) => p.breakdown.workflow),
      delivery: avg((p) => p.breakdown.delivery),
      deadlines: avg((p) => p.breakdown.deadlines),
      documentation: avg((p) => p.breakdown.documentation),
    },
  }
}

module.exports = {
  calculateProjectScore,
  calculateOrgMaturity,
  getMaturityTier,
}
