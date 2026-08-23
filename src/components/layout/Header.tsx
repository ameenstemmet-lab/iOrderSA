import Image from 'next/image'
import Link from 'next/link'

export function Header() {
  return (
    <header className="bg-charcoal text-cream px-6 py-3 flex items-center justify-between">
      <Link href="/" className="flex items-center gap-3">
        <Image src="/braaijointlogo.jpg" alt="The Braai Joint — Kenwyn" width={44} height={44} className="rounded-full" priority />
        <span className="font-black tracking-wide">THE BRAAI JOINT</span>
      </Link>
      <Link href="/order/status" className="text-sm text-cream/70 hover:text-cream">Track Order</Link>
    </header>
  )
}
