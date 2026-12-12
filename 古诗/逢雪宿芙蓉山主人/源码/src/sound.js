const rate = 24000
const tau = Math.PI * 2
const noise = () => 2 * Math.random() - 1
const samples = seconds => new Float32Array(Math.round(seconds * rate))

// 共振峰随犬吠时口腔的开合移动，山风和雪声则用固定频带。
function resonance(hz, bandwidth) {
  const r = Math.exp(-Math.PI * bandwidth / rate)
  let coefficient = 2 * r * Math.cos(tau * hz / rate)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return (x, frequency) => {
    if (frequency !== undefined) coefficient = 2 * r * Math.cos(tau * frequency / rate)
    const y = (1 - r) * (x - x2) + coefficient * y1 - r * r * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}

function air() {
  const out = samples(9)
  const gust = resonance(145, 165), pine = resonance(420, 385)
  const treble = resonance(1130, 830)
  for (let i = 0; i < out.length; i++) {
    const n = noise()
    out[i] = gust(n) + 0.43 * pine(n) + 0.12 * treble(n)
  }
  return out
}

function creek() {
  const out = samples(7)
  const bed = resonance(700, 970), ripple = resonance(2900, 2300)
  for (let i = 0; i < out.length; i++) out[i] = bed(noise()) + 0.42 * ripple(noise())
  // 水泡破开时音高短暂上扬。
  for (let i = 0; i < 660; i++) {
    const start = Math.floor(Math.random() * out.length)
    const frequency = 630 + 2300 * Math.random() ** 2
    const volume = 0.03 + 0.2 * Math.random() ** 3
    for (let j = 0; j < 960; j++) {
      const t = j / rate
      out[(start + j) % out.length] += volume * Math.sin(tau * frequency * t * (1 + 5 * t)) * Math.exp(-118 * t)
    }
  }
  return out
}

function footfall() {
  const out = samples(0.36)
  const body = resonance(118 + 16 * noise(), 90)
  const crust = resonance(950 + 130 * noise(), 1080)
  const grains = resonance(3500, 2950)
  let pressure = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const heel = t * 51 * Math.exp(1 - 51 * t)
    const toe = Math.exp(-(((t - 0.124) / 0.077) ** 2))
    pressure = Math.random() < 0.016 ? Math.random() : pressure * 0.976
    const crunch = (0.16 + pressure) * (crust(noise()) + 0.55 * grains(noise()))
    out[i] = body(noise()) * heel + crunch * (0.72 * heel + toe)
  }
  return out
}

function call(duration, pitch) {
  const out = samples(duration)
  const throat = resonance(460, 220), mouth = resonance(1120, 310), edge = resonance(2250, 630)
  let phase = 0, jitter = 1, strength = 1
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length
    const open = (1 - Math.exp(-19 * t)) * Math.exp(-3.5 * t * t)
    const frequency = pitch * (0.8 + open + 0.055 * Math.sin(39 * t))
    phase += frequency * jitter / rate
    if (phase >= 1) {
      phase -= 1
      jitter = 1 + 0.092 * noise()
      strength = 1 + 0.38 * noise()
    }
    const pulse = Math.min(1, phase / (0.34 + 0.1 * open))
    const voiced = Math.sin(tau * pulse) * Math.sin(Math.PI * pulse) * strength
    const breath = noise() * (0.15 + 0.67 * Math.exp(-18 * t) + 0.32 * t)
    const source = voiced + breath
    const tone = throat(source, 392 + 410 * open) + 0.68 * mouth(source, 870 + 524 * open)
      + 0.31 * edge(source, 2090 + 275 * open)
    const envelope = (1 - Math.exp(-68 * t)) * (1 - t) ** 1.45
    out[i] = Math.tanh(2.7 * tone) * envelope
  }
  return out
}

function valley() {
  const left = samples(2.2), right = samples(2.2)
  for (const [start, voice, level] of [[0, call(0.285, 211), 1], [0.405, call(0.24, 186), 0.78]]) {
    const offset = Math.round(start * rate)
    let distant = 0
    for (let i = 0; i < voice.length; i++) {
      distant += (voice[i] - distant) * 0.31
      left[offset + i] = right[offset + i] = level * distant
      voice[i] = distant
    }
    for (let n = 0; n < 86; n++) {
      const delay = 0.059 + (n + Math.random()) * 0.016
      const first = offset + Math.round(delay * rate)
      const amplitude = level * Math.exp(-3.6 * delay) * (n === 0 ? 0.29 : 0.092 * noise())
      const channel = Math.random() > 0.5 ? left : right
      for (let i = 0; i < voice.length; i++) channel[first + i] += amplitude * voice[i]
    }
  }
  return [left, right]
}

export function createSound() {
  let context, master, wind, water, suspendTimer
  let enabled = false, nextStep = 0, mixTime = 0
  const sounds = new Set()

  function play(channels, volume, repeat = false) {
    const buffer = context.createBuffer(channels.length, channels[0].length, rate)
    channels.forEach((data, i) => buffer.copyToChannel(data, i))
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = repeat
    const gain = context.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(master)
    if (!repeat) {
      sounds.add(source)
      source.onended = () => sounds.delete(source)
    }
    source.start()
    return gain.gain
  }

  function sync() {
    clearTimeout(suspendTimer)
    const audible = enabled && !document.hidden
    if (audible) context.resume()
    const now = context.currentTime
    master.gain.setTargetAtTime(audible ? 1 : 0, now, audible ? 0.29 : 0.024)
    if (!audible) {
      for (const source of sounds) source.stop(now + 0.12)
      sounds.clear()
      suspendTimer = setTimeout(() => context.suspend(), 180)
    }
  }

  function setEnabled(value) {
    enabled = value
    if (enabled && !context) {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      context = new Audio()
      master = context.createGain()
      master.gain.value = 0
      master.connect(context.destination)
      wind = play([air(), air()], 0.12, true)
      water = play([creek(), creek()], 0.025, true)
      document.addEventListener('visibilitychange', sync)
    }
    if (context) sync()
  }

  function update(seconds, progress, walking) {
    if (!enabled || !context || document.hidden) return
    const now = context.currentTime
    if (now >= mixTime) {
      const breeze = 0.124 + 0.036 * Math.sin(0.71 * seconds) + 0.026 * Math.sin(1.16 * seconds)
      wind.setTargetAtTime(breeze * (1 - 0.4 * progress), now, 0.21)
      const nearby = Math.exp(-(((progress - 0.33) / 0.22) ** 2))
      water.setTargetAtTime(0.012 + 0.044 * nearby, now, 0.27)
      mixTime = now + 0.086
    }
    if (walking && now >= nextStep) {
      play([footfall()], 0.21 + 0.027 * noise())
      nextStep = now + 0.54 + 0.029 * noise()
    }
  }

  function bark() {
    if (enabled && context && !document.hidden) play(valley(), 0.31)
  }

  return { setEnabled, update, bark }
}
