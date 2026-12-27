import type { WeatherType } from '../types/game'

// Eight original bars in eighth notes. An empty step lets the previous pluck decay.
const notes = [293.665, 349.228, 391.995, 440, 523.251, 587.33]
const score = [
  '0..2.13.',
  '4.31.2..',
  '1.0.3..4',
  '5..3.1..',
  '0.3..45.',
  '2..0.12.',
  '1..32.4.',
  '3.10....',
].join('')
const pulse = 60 / 112 / 2

export type Effect = 'step' | 'clue' | 'contradiction'
export class AudioSynth {
  private context?: AudioContext
  private master?: GainNode
  private rain?: GainNode
  private timer?: number
  private step = 0
  private next = 0
  private night = false
  private enabled = false
  private wet = false
  private noise?: AudioBuffer

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) {
      if (this.context) void this.context.suspend().catch(() => {})
      return
    }
    if (typeof AudioContext === 'undefined') return
    if (!this.context) {
      const a = (this.context = new AudioContext())
      this.master = a.createGain()
      this.master.gain.value = 0.67
      this.master.connect(a.destination)
      this.noise = a.createBuffer(1, Math.floor(a.sampleRate * 0.035), a.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.rain = this.rainBed(a)
      this.next = a.currentTime + 0.02
      this.timer = window.setInterval(() => this.schedule(), 80)
    }
    void this.context.resume().catch(() => {})
    this.schedule()
  }

  setEnvironment(minute: number, mode: WeatherType) {
    this.night = minute < 300 || minute >= 1200
    if (this.wet === (mode === 'RAIN')) return
    this.wet = mode === 'RAIN'
    if (this.context && this.rain)
      this.rain.gain.setTargetAtTime(this.wet ? 0.06 : 0, this.context.currentTime, 0.18)
  }

  private rainBed(a: AudioContext) {
    const rain = a.createBuffer(1, a.sampleRate * 3, a.sampleRate)
    const samples = rain.getChannelData(0)
    let b0 = 0,
      b1 = 0,
      b2 = 0
    for (let i = 0; i < samples.length; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99765 * b0 + white * 0.099046
      b1 = 0.963 * b1 + white * 0.2965164
      b2 = 0.57 * b2 + white * 1.0526913
      samples[i] = (b0 + b1 + b2 + white * 0.1848) * 0.21
    }
    const source = a.createBufferSource()
    source.buffer = rain
    source.loop = true
    const gain = a.createGain(),
      filter = a.createBiquadFilter()
    gain.gain.value = this.wet ? 0.06 : 0
    filter.type = 'lowpass'
    filter.frequency.value = 1200
    source.connect(filter).connect(gain).connect(this.master!)
    source.start()
    return gain
  }

  private schedule() {
    if (!this.enabled || !this.context) return
    const now = this.context.currentTime
    if (this.next < now - 0.1) this.next = now + 0.01
    while (this.next < now + 0.25) {
      const note = score[this.step]
      if (note !== '.')
        this.tone(
          notes[Number(note)] / (this.night ? 2 : 1),
          'triangle',
          this.next,
          score[(this.step + 1) % score.length] === '.' ? 0.45 : 0.22,
          this.step % 8 === 0 ? 0.075 : 0.052,
          900,
        )
      this.next += pulse
      this.step = (this.step + 1) % score.length
    }
  }

  private tone(
    hz: number,
    kind: OscillatorType,
    start: number,
    duration: number,
    level: number,
    cutoff = 2600,
  ) {
    const a = this.context!
    const osc = a.createOscillator(),
      gain = a.createGain(),
      filter = a.createBiquadFilter()
    osc.type = kind
    osc.frequency.value = hz
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(level, start + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(filter).connect(gain).connect(this.master!)
    osc.start(start)
    osc.stop(start + duration)
  }

  play(effect: Effect) {
    if (!this.enabled || !this.context) return
    const a = this.context,
      t = a.currentTime
    if (effect === 'step') {
      const source = a.createBufferSource(),
        filter = a.createBiquadFilter(),
        gain = a.createGain()
      source.buffer = this.noise!
      filter.type = 'bandpass'
      filter.frequency.value = 420
      gain.gain.setValueAtTime(0.26, t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035)
      source.connect(filter).connect(gain).connect(this.master!)
      source.start(t)
      source.stop(t + 0.035)
    } else if (effect === 'clue') {
      ;[523.25, 659.26, 783.99, 1046.5].forEach((hz, i) =>
        this.tone(hz, 'square', t + i * 0.07, 0.07, 0.064),
      )
    } else {
      this.tone(185, 'sawtooth', t, 0.18, 0.09)
      this.tone(261.63, 'sawtooth', t, 0.18, 0.09)
      this.tone(90, 'triangle', t, 0.35, 0.22)
    }
  }

  dispose() {
    if (this.timer !== undefined) window.clearInterval(this.timer)
    this.enabled = false
    if (this.context) void this.context.close().catch(() => {})
    this.context = undefined
    this.rain = undefined
  }
}
