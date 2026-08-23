const STAGES = ['received', 'accepted', 'preparing', 'ready', 'collected'] as const

const STAGE_COLORS: Record<(typeof STAGES)[number], { text: string; dot: string }> = {
  received: { text: 'text-brand-red', dot: 'bg-brand-red' },
  accepted: { text: 'text-brand-red', dot: 'bg-brand-red' },
  preparing: { text: 'text-orange-600', dot: 'bg-orange-600' },
  ready: { text: 'text-green-600', dot: 'bg-green-600' },
  collected: { text: 'text-green-600', dot: 'bg-green-600' },
}

export function StatusTimeline({ status }: { status: string }) {
  const currentIndex = STAGES.indexOf(status as (typeof STAGES)[number])
  if (status === 'cancelled' || status === 'rejected') {
    return <p className="font-bold text-brand-red">This order was {status}.</p>
  }
  return (
    <ol className="flex flex-col gap-2">
      {STAGES.map((stage, i) => {
        const reached = i <= currentIndex
        const colors = STAGE_COLORS[stage]
        return (
          <li key={stage} className={`flex items-center gap-3 ${reached ? `${colors.text} font-bold` : 'text-charcoal/40'}`}>
            <span className={`h-3 w-3 rounded-full ${reached ? colors.dot : 'bg-charcoal/20'}`} />
            {stage.toUpperCase()}
            {stage === 'collected' && status === 'collected' && <span aria-hidden="true">✓</span>}
          </li>
        )
      })}
    </ol>
  )
}
