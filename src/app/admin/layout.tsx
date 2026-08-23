import Link from 'next/link'

const links = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/kitchen', label: 'Kitchen' },
  { href: '/admin/menu', label: 'Menu' },
  { href: '/admin/hours', label: 'Hours' },
  { href: '/admin/settings', label: 'Settings' },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-cream">
      <nav className="flex gap-4 overflow-x-auto bg-charcoal px-4 py-3">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="whitespace-nowrap text-sm font-bold text-cream/80 hover:text-cream">
            {l.label}
          </Link>
        ))}
      </nav>
      <main className="p-4">{children}</main>
    </div>
  )
}
