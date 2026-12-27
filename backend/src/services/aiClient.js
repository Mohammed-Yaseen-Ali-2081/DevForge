const config = require('../config/env')

async function queryAiService({ query, organizationId, projectId, knowledgeDocs, summaryStats }) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), config.aiRequestTimeoutMs)

  try {
    const response = await fetch(`${config.aiServiceUrl}/api/rag/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        organization_id: organizationId,
        project_id: projectId || null,
        documents: knowledgeDocs,
        summary: summaryStats,
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`AI service responded ${response.status}: ${errText}`)
    }

    return await response.json()
  } catch (err) {
    // Graceful local grounded fallback if Python AI service is offline
    return buildLocalFallbackAnswer({ query, knowledgeDocs, summaryStats, reason: err.message })
  } finally {
    clearTimeout(timeout)
  }
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2)
}

function buildLocalFallbackAnswer({ query, knowledgeDocs, summaryStats }) {
  const qTokens = new Set(tokenize(query))
  const scored = knowledgeDocs
    .map((doc) => {
      const dTokens = tokenize(`${doc.title} ${doc.content} ${doc.category}`)
      const matches = dTokens.filter((t) => qTokens.has(t)).length
      const score = qTokens.size > 0 ? matches / Math.sqrt(dTokens.length + 1) : 0
      return { doc, score }
    })
    .sort((a, b) => b.score - a.score)

  const top = scored.filter((item) => item.score > 0).slice(0, 4)
  const sources = (top.length > 0 ? top : scored.slice(0, 3)).map((item) => ({
    id: item.doc.id,
    title: item.doc.title,
    category: item.doc.category,
    project_name: item.doc.project_name || null,
    relevance: Number(item.score.toFixed(3)),
    excerpt: item.doc.content.slice(0, 220),
  }))

  const lines = []
  if (summaryStats) {
    lines.push(
      `Snapshot: ${summaryStats.projects} project(s), ${summaryStats.open_tasks} open task(s), ${summaryStats.overdue_tasks} overdue, ${summaryStats.blocked_items} blocked item(s), average Engineering Score ${summaryStats.avg_score}/100.`,
    )
  }

  if (sources.length > 0) {
    lines.push('Most relevant engineering knowledge retrieved:')
    sources.forEach((s, idx) => {
      lines.push(`${idx + 1}. [${s.category}] ${s.title}: ${s.excerpt}`)
    })
  } else {
    lines.push('No matching engineering records were found for your query yet.')
  }

  return {
    answer: lines.join('\n\n'),
    mode: 'local-fallback',
    sources,
    query_processed: Array.from(qTokens).join(' '),
  }
}

module.exports = { queryAiService }
