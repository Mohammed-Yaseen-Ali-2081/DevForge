const ROLES = {
  ORG_OWNER: 'ORG_OWNER',
  MANAGER: 'MANAGER',
  PROJECT_MANAGER: 'PROJECT_MANAGER',
  TEAM_LEAD: 'TEAM_LEAD',
  DEVELOPER: 'DEVELOPER',
  INTERN: 'INTERN',
  STUDENT: 'STUDENT',
}

const MANAGEMENT_ROLES = [ROLES.ORG_OWNER, ROLES.MANAGER]
const PROJECT_ADMIN_ROLES = [ROLES.ORG_OWNER, ROLES.MANAGER, ROLES.PROJECT_MANAGER]
const LEADERSHIP_ROLES = [
  ROLES.ORG_OWNER,
  ROLES.MANAGER,
  ROLES.PROJECT_MANAGER,
  ROLES.TEAM_LEAD,
]
const CONTRIBUTOR_ROLES = [
  ROLES.ORG_OWNER,
  ROLES.MANAGER,
  ROLES.PROJECT_MANAGER,
  ROLES.TEAM_LEAD,
  ROLES.DEVELOPER,
]
const ALL_ROLES = Object.values(ROLES)

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function projectKey(name) {
  const cleaned = String(name || 'PRJ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (cleaned.length >= 2) {
    return cleaned
      .slice(0, 4)
      .map((w) => w[0].toUpperCase())
      .join('')
  }
  return (cleaned[0] || 'PRJ').slice(0, 4).toUpperCase()
}

module.exports = {
  ROLES,
  MANAGEMENT_ROLES,
  PROJECT_ADMIN_ROLES,
  LEADERSHIP_ROLES,
  CONTRIBUTOR_ROLES,
  ALL_ROLES,
  slugify,
  projectKey,
}
