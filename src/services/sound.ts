let context: AudioContext | undefined

export function chime(correct: boolean) {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume().catch(() => {})
    const audio = context
    const start = audio.currentTime
    const notes = correct ? [659, 880] : [293, 233]
    notes.forEach((frequency, i) => {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      const time = start + i * 0.085
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      oscillator.connect(gain)
      gain.connect(audio.destination)
      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.exponentialRampToValueAtTime(0.07, time + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2)
      oscillator.start(time)
      oscillator.stop(time + 0.21)
    })
  } catch {
    // Sound is optional on browsers without Web Audio.
  }
}
