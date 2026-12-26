import type { PieceRenderObject } from 'react-chessboard'

const files = import.meta.glob<string>('../assets/pieces/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

/** The Merida pieces by Armando Hernandez Marroquin, by names such as `wK`. */
export const pieces: PieceRenderObject = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path.slice(-6, -4),
    () => <img src={url} alt="" draggable={false} className="size-full" />,
  ]),
)
