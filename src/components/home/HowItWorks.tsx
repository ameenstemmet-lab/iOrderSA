const steps = [
  { n: '01', title: 'CHOOSE', body: 'Pick your favourite Braai Joint food.' },
  { n: '02', title: 'ORDER', body: 'Select your collection time.' },
  { n: '03', title: 'COLLECT', body: "We'll have it ready for you." },
]

export function HowItWorks() {
  return (
    <section className="bg-cream text-charcoal px-6 py-16">
      <h2 className="text-3xl font-black text-center">HOW IT WORKS</h2>
      <div className="mt-10 grid gap-8 md:grid-cols-3 max-w-4xl mx-auto">
        {steps.map((s) => (
          <div key={s.n} className="text-center">
            <p className="text-brand-red font-black text-4xl">{s.n}</p>
            <p className="font-bold text-xl mt-2">{s.title}</p>
            <p className="mt-1 text-charcoal/70">{s.body}</p>
          </div>
        ))}
      </div>
      <p className="text-center mt-8 font-bold">Pay when collecting.</p>
    </section>
  )
}
