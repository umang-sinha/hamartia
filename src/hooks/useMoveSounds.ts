import { useCallback, useEffect, useRef, useState } from 'react'
import { loadSoundOn, playSound, saveSoundOn, soundOf, stopSound } from '../lib/sound'
import { count } from '../lib/usage'

/** Plays the sound of `san`, the move that led to `fen`, whenever the board changes. */
export function useMoveSounds(fen: string, san: string | null) {
  const [on, setOn] = useState(loadSoundOn)
  const shown = useRef(fen)

  useEffect(() => {
    if (shown.current === fen) return
    shown.current = fen
    if (on && san) void playSound(soundOf(san))
  }, [fen, san, on])

  const toggle = useCallback(() => {
    if (on) {
      stopSound()
      count('sounds-off')
    }
    saveSoundOn(!on)
    setOn(!on)
  }, [on])

  return [on, toggle] as const
}
