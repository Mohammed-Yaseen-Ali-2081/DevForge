function ScoreRing({ score = 0, label = 'Score', size = 128 }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)))
  const strokeWidth = 10
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference

  const strokeColor =
    clamped >= 85
      ? '#34d399'
      : clamped >= 70
        ? '#3b82f6'
        : clamped >= 55
          ? '#22d3ee'
          : clamped >= 35
            ? '#fbbf24'
            : '#fb7185'

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#1e293b"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-bold text-white">{clamped}</span>
        <span className="text-xs font-medium text-slate-400">{label}</span>
      </div>
    </div>
  )
}

export default ScoreRing
