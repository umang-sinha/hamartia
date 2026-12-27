import capture from '../assets/sounds/capture.wav'
import check from '../assets/sounds/check.mp3'
import checkmate from '../assets/sounds/checkmate.mp3'
import move1 from '../assets/sounds/move-1.wav'
import move2 from '../assets/sounds/move-2.wav'

export type Sound = 'move' | 'capture' | 'check' | 'checkmate'

/** Recordings of each sound. They take turns, as no two moves on a real board sound the same. */
const FILES: Record<Sound, string[]> = {
  move: [move1, move2],
  capture: [capture],
  check: [check],
  checkmate: [checkmate],
}

export function soundOf(san: string): Sound {
  if (san.endsWith('#')) return 'checkmate'
  if (san.endsWith('+')) return 'check'
  return san.includes('x') ? 'capture' : 'move'
}

let context: AudioContext | null = null
let turn = 0
/** The volume of the sound now playing. */
let playing: GainNode | null = null
const loaded = new Map<string, Promise<AudioBuffer>>()

export async function playSound(sound: Sound): Promise<void> {
  try {
    const audio = (context ??= new AudioContext())
    // Browsers hold sound back until the first click or key press.
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
    const files = FILES[sound]
    const buffer = await load(audio, files[turn++ % files.length])
    stopSound()
    playing = new GainNode(audio)
    const source = new AudioBufferSourceNode(audio, { buffer })
    source.connect(playing).connect(audio.destination)
    source.start()
  } catch {
    // No sound on this device, or no connection to load it. The next move tries again.
  }
}

/** Fades out quickly, so a long sound does not ring on into the next move. */
export function stopSound(): void {
  if (context) playing?.gain.setTargetAtTime(0, context.currentTime, 0.03)
}

function load(audio: AudioContext, file: string): Promise<AudioBuffer> {
  let buffer = loaded.get(file)
  if (!buffer) {
    buffer = fetch(file)
      .then((response) => response.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
    buffer.catch(() => loaded.delete(file))
    loaded.set(file, buffer)
  }
  return buffer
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
