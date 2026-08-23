// Short synthesized notification chime — a soft two-note "ding", not a
// harsh alarm. No external audio file needed. Browsers require a prior
// user interaction on the page before audio is allowed to play (autoplay
// policy); this fails silently if that hasn't happened yet, e.g. right
// after the page first loads.
export function playNotificationSound(): void {
  try {
    const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioContextClass()
    const now = ctx.currentTime
    const notes = [
      { freq: 880, offset: 0, duration: 0.14 },
      { freq: 1108, offset: 0.1, duration: 0.16 },
    ]
    notes.forEach(({ freq, offset, duration }) => {
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, now + offset)
      gain.gain.exponentialRampToValueAtTime(0.12, now + offset + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration)
      oscillator.connect(gain)
      gain.connect(ctx.destination)
      oscillator.start(now + offset)
      oscillator.stop(now + offset + duration)
    })
  } catch {
    // Web Audio unsupported or blocked — fail silently.
  }
}
