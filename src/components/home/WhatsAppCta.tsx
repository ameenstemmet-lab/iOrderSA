'use client'

export function WhatsAppCta({ message, label = 'Order on WhatsApp' }: { message: string; label?: string }) {
  const href = `https://wa.me/27652168747?text=${encodeURIComponent(message)}`
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center rounded-md border-2 border-cream px-6 py-3 font-bold text-cream hover:bg-cream hover:text-charcoal transition-colors"
    >
      {label}
    </a>
  )
}
