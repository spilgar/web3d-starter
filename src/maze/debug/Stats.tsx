import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export const stats = { fps: 0, worstMs: 0, calls: 0, triangles: 0 }

/** Measures from inside the render loop. */
export function Stats() {
  const window_ = useRef({ frames: 0, time: 0, worst: 0 })
  useFrame(({ gl }, delta) => {
    const w = window_.current
    w.frames++
    w.time += delta
    w.worst = Math.max(w.worst, delta)
    if (w.time < 0.5) return
    stats.fps = w.frames / w.time
    stats.worstMs = w.worst * 1000
    stats.calls = gl.info.render.calls // draw calls of the previous frame
    stats.triangles = gl.info.render.triangles
    window_.current = { frames: 0, time: 0, worst: 0 }
  })
  return null
}
