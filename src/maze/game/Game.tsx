import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BallCollider, CuboidCollider, RigidBody, useBeforePhysicsStep, type RapierRigidBody } from '@react-three/rapier'
import { Path, Shape, Vector3, type Group, type Object3D, type PerspectiveCamera } from 'three'
import { targetTilt } from './input'
import type { Level, Point } from './level'
import type { Tilt } from './tiltMath'

export const GRAVITY = 25 // cells per second squared; tuned by feel, not real-world units
const RADIUS = 0.3
const HOLE_RADIUS = 0.42
const HOLE_CATCH = 0.3 // the marble falls once its centre is this close to the hole's centre
const WALL_HEIGHT = 0.6
const FALL_SECONDS = 0.45

type Props = { level: Level; playing: boolean; round: number; onFall: () => void; onWin: () => void }

// THE IDEA BEHIND THIS FILE
// Physically, tilting a board under a fixed gravity is the same as keeping the board flat
// and tilting gravity the other way (it is only a change of viewpoint). So:
//   - the physics world never moves: a flat floor, fixed walls, and a gravity vector that swings;
//   - only the picture rotates: everything visible sits inside one <group> that we tilt.
// Physics positions are therefore "board coordinates", ready to use inside that group.
// (This ignores the small kick a real board gives the ball while it is turning.)
export function Game({ level, playing, round, onFall, onWin }: Props) {
  const board = useRef<Group>(null)
  const tilt = useRef<Tilt>({ x: 0, y: 0 })
  const body = useRef<RapierRigidBody>(null)
  const proxy = useRef<Object3D>(null) // invisible; Rapier moves it, smoothed between physics steps
  const marble = useRef<Group>(null)
  const falling = useRef<{ t: number; from: Vector3; hole: Point } | null>(null)
  const won = useRef(false)

  const start: [number, number, number] = [level.start.x, RADIUS, level.start.z]

  const reset = () => {
    falling.current = null
    won.current = false
    const b = body.current
    if (!b) return
    b.setEnabled(true)
    b.setTranslation({ x: start[0], y: start[1], z: start[2] }, true)
    b.setLinvel({ x: 0, y: 0, z: 0 }, true)
    b.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }
  useEffect(reset, [round])

  useBeforePhysicsStep((world) => {
    const { x, y } = tilt.current
    // Gravity of length GRAVITY, leaning right by x and "up the screen" (-z) by y.
    const g = new Vector3(Math.tan(x), -1, -Math.tan(y)).setLength(GRAVITY)
    world.gravity = { x: g.x, y: g.y, z: g.z }
  })

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    // Ease towards the input. This filters sensor noise; the exp() keeps it frame-rate independent.
    const target = playing && !won.current ? targetTilt() : { x: 0, y: 0 }
    const k = 1 - Math.exp(-14 * dt)
    tilt.current.x += (target.x - tilt.current.x) * k
    tilt.current.y += (target.y - tilt.current.y) * k

    // Rotating around z dips the right edge; rotating around x dips the far (top) edge.
    board.current?.rotation.set(-tilt.current.y, 0, -tilt.current.x)

    const m = marble.current
    const p = proxy.current
    const b = body.current
    if (!m || !p || !b) return

    const fall = falling.current
    if (fall) {
      fall.t += dt / FALL_SECONDS
      const e = Math.min(fall.t, 1)
      m.position.lerpVectors(fall.from, new Vector3(fall.hole.x, -0.19, fall.hole.z), e * e)
      if (fall.t >= 1.6) reset()
      return
    }

    p.getWorldPosition(m.position) // world position = board coordinates, as the physics world never tilts
    p.getWorldQuaternion(m.quaternion)

    const at = b.translation()
    const near = (q: Point, r: number) => Math.hypot(at.x - q.x, at.z - q.z) < r
    const hole = level.holes.find((h) => near(h, HOLE_CATCH))
    if (hole) {
      falling.current = { t: 0, from: m.position.clone(), hole }
      b.setEnabled(false)
      onFall()
    } else if (!won.current && near(level.exit, 0.35)) {
      won.current = true
      onWin()
    }
  })

  return (
    <>
      <FitCamera width={level.width} depth={level.depth} />

      {/* Physics only: invisible, never rotates. */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[level.width / 2, 0.5, level.depth / 2]} position={[0, -0.5, 0]} friction={1} />
        {level.walls.map((w, i) => (
          // Collider sizes are HALF extents, unlike boxGeometry's full sizes.
          <CuboidCollider key={i} args={[w.width / 2, WALL_HEIGHT, w.depth / 2]} position={[w.x, WALL_HEIGHT, w.z]} />
        ))}
      </RigidBody>
      {/* canSleep off: a resting body would ignore the gravity changing under it. */}
      <RigidBody ref={body} position={start} colliders={false} canSleep={false} ccd linearDamping={0.2} angularDamping={0.2}>
        <BallCollider args={[RADIUS]} friction={1} restitution={0.3} />
        <object3D ref={proxy} />
      </RigidBody>

      {/* Picture only: this is what tilts. */}
      <group ref={board}>
        <BoardMesh level={level} />
        <group ref={marble} position={start}>
          <mesh castShadow>
            <sphereGeometry args={[RADIUS, 48, 32]} />
            <meshStandardMaterial color="#dfe6ee" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* A painted band, so you can see that the marble rolls rather than slides. */}
          <mesh rotation={[0.6, 0.4, 0]}>
            <torusGeometry args={[RADIUS * 0.99, 0.025, 8, 48]} />
            <meshStandardMaterial color="#d2452f" roughness={0.4} />
          </mesh>
        </group>
      </group>
    </>
  )
}

function BoardMesh({ level }: { level: Level }) {
  const { width, depth, holes, walls, exit } = level

  // A rectangle with circles cut out, pushed into 3D (extruded) to get real holes.
  // Shapes are drawn in x/y; after rotating -90 degrees around x, shape y becomes world -z.
  const slab = useMemo(() => {
    const w = width / 2
    const d = depth / 2
    const shape = new Shape().moveTo(-w, -d).lineTo(w, -d).lineTo(w, d).lineTo(-w, d).closePath()
    for (const h of holes) shape.holes.push(new Path().absarc(h.x, -h.z, HOLE_RADIUS, 0, Math.PI * 2, true))
    return shape
  }, [width, depth, holes])

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.5} receiveShadow>
        <extrudeGeometry args={[slab, { depth: 0.5, bevelEnabled: false, curveSegments: 32 }]} />
        <meshStandardMaterial color="#c8955a" roughness={0.75} />
      </mesh>
      {holes.map((h, i) => (
        <mesh key={i} position={[h.x, -0.49, h.z]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[HOLE_RADIUS, 32]} />
          <meshBasicMaterial color="#0b0806" />
        </mesh>
      ))}
      {walls.map((w, i) => (
        <mesh key={i} position={[w.x, WALL_HEIGHT / 2, w.z]} castShadow receiveShadow>
          <boxGeometry args={[w.width, WALL_HEIGHT, w.depth]} />
          <meshStandardMaterial color="#6b4226" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[exit.x, 0.01, exit.z]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[0.4, 32]} />
        <meshStandardMaterial color="#35b36b" emissive="#1d7a45" emissiveIntensity={0.6} />
      </mesh>
    </>
  )
}

/** Moves the camera back far enough for the whole board to fit, in portrait or landscape. */
function FitCamera({ width, depth }: { width: number; depth: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  useEffect(() => {
    // Visible half-height at distance 1 is tan(fov / 2); half-width is that times the aspect ratio.
    const t = Math.tan((camera.fov * Math.PI) / 360)
    const distance = Math.max((depth / 2 + 1) / t, (width / 2 + 0.55) / (t * (size.width / size.height)))
    const lean = 0.22 // look slightly from the near side so the walls have some depth
    camera.position.set(0, distance * Math.cos(lean), distance * Math.sin(lean))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }, [camera, size, width, depth])
  return null
}
