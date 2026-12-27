const TONE_MAP = {
  COMPLETED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  DONE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  APPROVED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  RELEASED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  ACTIVE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  Optimizing: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',

  IN_PROGRESS: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  CONVERTED: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  READY: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  Managed: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  STARTUP: 'bg-blue-500/10 text-blue-400 border-blue-500/20',

  IN_REVIEW: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  UNDER_REVIEW: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  Defined: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  STUDENT: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',

  HIGH: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  ON_HOLD: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  Developing: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  ENTERPRISE: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',

  BLOCKED: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  CRITICAL: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  REJECTED: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  Initial: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
}

export function Badge({ label, value, className = '' }) {
  const key = value || label
  const tone = TONE_MAP[key] || 'bg-slate-800 text-slate-300 border-slate-700'
  const text = String(label || value || '').replace(/_/g, ' ')

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${tone} ${className}`}
    >
      {text}
    </span>
  )
}

export default Badge
