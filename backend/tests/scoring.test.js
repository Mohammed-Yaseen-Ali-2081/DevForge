const { calculateProjectScore, calculateOrgMaturity, getMaturityTier } = require('../src/services/scoring')

describe('Engineering Score & Maturity Service', () => {
  const fixedNow = new Date('2026-12-27T12:00:00Z')

  it('returns high Optimizing score for a fully completed, documented, on-time project', () => {
    const project = {
      stages: [
        { status: 'COMPLETED', checklist: ['a', 'b'], completedItems: ['a', 'b'] },
        { status: 'COMPLETED', checklist: ['c'], completedItems: ['c'] },
      ],
      tasks: [
        { status: 'DONE', dueDate: '2026-12-25T00:00:00Z', completedAt: '2026-12-24T00:00:00Z' },
        { status: 'DONE', dueDate: '2026-12-26T00:00:00Z', completedAt: '2026-12-25T00:00:00Z' },
      ],
      documents: [
        { type: 'REQUIREMENT' },
        { type: 'ARCHITECTURE' },
        { type: 'ADR' },
        { type: 'GUIDE' },
      ],
    }

    const result = calculateProjectScore(project, fixedNow)
    expect(result.score).toBe(100)
    expect(result.maturity).toBe('Optimizing')
    expect(result.breakdown.workflow).toBe(100)
    expect(result.breakdown.delivery).toBe(100)
    expect(result.breakdown.deadlines).toBe(100)
    expect(result.breakdown.documentation).toBe(100)
  })

  it('penalizes overdue tasks, blocked stages, and missing documentation', () => {
    const project = {
      stages: [
        { status: 'COMPLETED', checklist: ['a'], completedItems: ['a'] },
        { status: 'BLOCKED', checklist: ['b'], completedItems: [] },
        { status: 'UPCOMING', checklist: ['c'], completedItems: [] },
      ],
      tasks: [
        { status: 'TODO', dueDate: '2026-12-20T00:00:00Z', completedAt: null },
        { status: 'BLOCKED', dueDate: '2026-12-22T00:00:00Z', completedAt: null },
      ],
      documents: [],
    }

    const result = calculateProjectScore(project, fixedNow)
    expect(result.score).toBeLessThan(35)
    expect(result.maturity).toBe('Initial')
    expect(result.counts.overdueTasks).toBe(2)
    expect(result.counts.blockedStages).toBe(1)
    expect(result.counts.blockedTasks).toBe(1)
    expect(result.recommendations.length).toBeGreaterThanOrEqual(4)
  })

  it('aggregates organization maturity correctly across multiple projects', () => {
    const empty = calculateOrgMaturity([])
    expect(empty.averageScore).toBe(0)
    expect(empty.maturity).toBe('Initial')

    const combined = calculateOrgMaturity([
      { score: 80, breakdown: { workflow: 90, delivery: 80, deadlines: 70, documentation: 80 } },
      { score: 60, breakdown: { workflow: 50, delivery: 60, deadlines: 70, documentation: 60 } },
    ])
    expect(combined.averageScore).toBe(70)
    expect(combined.maturity).toBe('Managed')
    expect(getMaturityTier(55).label).toBe('Defined')
  })
})
