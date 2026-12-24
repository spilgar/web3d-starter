import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { DebugPanel } from './debug/DebugPanel'
import { Stats } from './debug/Stats'
import { Game, GRAVITY } from './game/Game'
import { enableMotion, recentre, sensorInfo } from './game/input'
import { LEVEL_1, parseLevel } from './game/level'
import { keepScreenAwake } from './game/wakeLock'

const level = parseLevel(LEVEL_1)

export function App() {
  const [screenState, setScreen] = useState<'menu' | 'playing' | 'won'>('menu')
  const [round, setRound] = useState(0)
  const [falls, setFalls] = useState(0)
  const [hint, setHint] = useState('')

  const start = async () => {
    keepScreenAwake()
    // Must be the first await after the tap, or iOS refuses to show the permission prompt.
    const motion = await enableMotion().catch(() => 'denied' as const)
    setScreen('playing')
    if (motion === 'denied') {
      setHint('Motion access was refused. Drag to tilt, or close this tab, reopen the page and tap Allow.')
    } else {
      // Laptops accept the call but never send a reading.
      setTimeout(() => {
        if (!sensorInfo.events) setHint('No motion sensor found. Drag, or use the arrow keys or WASD.')
      }, 1000)
    }
  }

  const restart = () => {
    setRound((r) => r + 1)
    setFalls(0)
    recentre()
    setScreen('playing')
  }

  useEffect(() => {
    if (!hint) return
    const id = setTimeout(() => setHint(''), 7000)
    return () => clearTimeout(id)
  }, [hint])

  return (
    <>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 40 }}>
        <color attach="background" args={['#14110f']} />
        <hemisphereLight args={['#fff4e6', '#3a2a1c', 1.4]} />
        <directionalLight
          position={[4, 10, 3]}
          intensity={2.2}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-8}
          shadow-camera-right={8}
          shadow-camera-top={8}
          shadow-camera-bottom={-8}
        />
        {/* Suspense: Rapier is WebAssembly and takes a moment to load. */}
        <Suspense fallback={null}>
          <Physics gravity={[0, -GRAVITY, 0]} timeStep={1 / 60}>
            <Game
              level={level}
              playing={screenState === 'playing'}
              round={round}
              onFall={() => setFalls((n) => n + 1)}
              onWin={() => setScreen('won')}
            />
          </Physics>
        </Suspense>
        <Stats />
      </Canvas>

      {screenState !== 'menu' && (
        <div className="bar">
          <span>Falls: {falls}</span>
          <button onClick={recentre}>Recentre</button>
          <button onClick={restart}>Restart</button>
        </div>
      )}
      {hint && <p className="hint">{hint}</p>}

      {screenState === 'menu' && (
        <div className="overlay">
          <h1>Tilt Maze</h1>
          <p>Roll the marble to the green spot. Avoid the holes.</p>
          <p>Hold your phone the way you want "level" to be, then tap.</p>
          <button className="big" onClick={start}>Play</button>
        </div>
      )}
      {screenState === 'won' && (
        <div className="overlay">
          <h1>You made it!</h1>
          <p>{falls === 0 ? 'Without a single fall.' : `Falls on the way: ${falls}`}</p>
          <button className="big" onClick={restart}>Play again</button>
        </div>
      )}

      <DebugPanel />
    </>
  )
}
