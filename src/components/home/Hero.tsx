import Image from 'next/image'
import Link from 'next/link'
import { WhatsAppCta } from './WhatsAppCta'

export function Hero() {
  return (
    <section className="bg-charcoal text-cream px-6 py-16 text-center">
      <Image src="/braaijointlogo.jpg" alt="The Braai Joint — Kenwyn" width={140} height={140} className="mx-auto rounded-full" priority />
      <p className="text-brand-gold font-bold tracking-widest text-sm mt-6">THE BRAAI JOINT</p>
      <h1 className="text-5xl font-black mt-2">KENWYN</h1>
      <p className="mt-3 text-lg text-cream/80">Real Flavour. Real Good.</p>
      <div className="mt-8 flex flex-col gap-3 items-center">
        <Link
          href="/order"
          className="w-full max-w-xs rounded-md bg-brand-red px-6 py-4 font-bold text-lg text-cream text-center hover:bg-red-800 transition-colors"
        >
          ORDER ONLINE
        </Link>
        <WhatsAppCta message="Hi The Braai Joint, I'd like to place an order." label="ORDER ON WHATSAPP" />
      </div>
      <p className="mt-8 text-sm text-cream/60">
        Friday 17:00–21:00 · Saturday 13:00–20:00 · Based in Kenwyn · Cash & Immediate EFT Accepted
      </p>
    </section>
  )
}
