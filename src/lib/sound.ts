export type Sound = 'move' | 'capture' | 'check'

export function soundOf(san: string): Sound {
  if (/[+#]$/.test(san)) return 'check'
  return san.includes('x') ? 'capture' : 'move'
}

let context: AudioContext | null = null

/** Plays a knock of wood on wood, made on the spot, so there are no sound files to load. */
export function playSound(sound: Sound): void {
  try {
    context ??= new AudioContext()
    // Browsers hold sound back until the first click or key press.
    if (context.state === 'suspended') void context.resume().catch(() => {})
    const now = context.currentTime
    if (sound === 'capture') {
      knock(context, now, 260, 0.5)
      knock(context, now + 0.045, 190, 0.6)
    } else {
      knock(context, now, 210, 0.5)
    }
    if (sound === 'check') tone(context, now + 0.05, 660, 0.12, 0.16)
  } catch {
    // No sound on this device.
  }
}

/** A short low tone that drops in pitch, with a click of noise on top. */
function knock(audio: BaseAudioContext, at: number, pitch: number, volume: number) {
  const body = tone(audio, at, pitch, volume, 0.07)
  body.frequency.exponentialRampToValueAtTime(pitch / 2, at + 0.07)

  const length = Math.ceil(audio.sampleRate * 0.02)
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
  const click = new AudioBufferSourceNode(audio, { buffer })
  const filter = new BiquadFilterNode(audio, { type: 'bandpass', frequency: 1800, Q: 0.8 })
  click.connect(filter).connect(new GainNode(audio, { gain: volume * 0.7 })).connect(audio.destination)
  click.start(at)
}

function tone(audio: BaseAudioContext, at: number, pitch: number, volume: number, length: number) {
  const source = new OscillatorNode(audio, { frequency: pitch })
  source.frequency.setValueAtTime(pitch, at)
  const gain = new GainNode(audio, { gain: 0 })
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + length)
  source.connect(gain).connect(audio.destination)
  source.start(at)
  source.stop(at + length)
  return source
}

const KEY = 'hamartia:sound'

export function loadSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function saveSoundOn(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // Only the setting is lost.
  }
}
