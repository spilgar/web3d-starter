import { useEffect, useState } from 'react'
import { sensorInfo, targetTilt } from '../game/input'
import { errors } from './errors'
import { stats } from './Stats'

/** Open with the Debug button, or add ?debug to the address. */
export function DebugPanel() {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has('debug'))
  const [, refresh] = useState(0)
  useEffect(() => {
    const id = setInterval(() => refresh((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [])

  const failures = errors.filter((e) => !e.startsWith('warn')).length
  const tilt = targetTilt()
  const deg = (r: number) => ((r * 180) / Math.PI).toFixed(1)
  return (
    <div className="debug">
      {open && (
        <pre>
          {`FPS ${stats.fps.toFixed(0)}  worst frame ${stats.worstMs.toFixed(0)} ms
draw calls ${stats.calls}  triangles ${stats.triangles}
sensor events ${sensorInfo.events}  beta ${sensorInfo.beta.toFixed(1)}  gamma ${sensorInfo.gamma.toFixed(1)}
board tilt x ${deg(tilt.x)}°  y ${deg(tilt.y)}°
errors and warnings: ${errors.length}
${errors.slice(-4).join('\n')}`}
        </pre>
      )}
      <button onClick={() => setOpen(!open)}>Debug{failures ? ` (${failures} errors)` : ''}</button>
    </div>
  )
}
