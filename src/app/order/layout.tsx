import { Header } from '@/components/layout/Header'

export default function OrderLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      {children}
    </>
  )
}
