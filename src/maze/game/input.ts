import { clamp, orientationToTilt, type Tilt } from './tiltMath'

export const MAX_TILT = 0.2 // radians (about 11 degrees) of board tilt
const SENSOR_GAIN = 0.75 // board angle per phone angle
const DRAG_PIXELS = 100 // drag distance for full tilt

let neutral: Tilt | null = null
let sensor: Tilt = { x: 0, y: 0 }
let drag: Tilt | null = null
let dragFrom = { x: 0, y: 0 }
const keys = new Set<string>()

export const sensorInfo = { events: 0, beta: 0, gamma: 0 }

function onOrientation(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return
  sensorInfo.events++
  sensorInfo.beta = e.beta
  sensorInfo.gamma = e.gamma
  const now = orientationToTilt(e.beta, e.gamma, screen.orientation?.angle ?? 0)
  neutral ??= now // however you hold the phone when you start counts as "level"
  sensor = { x: (now.x - neutral.x) * SENSOR_GAIN, y: (now.y - neutral.y) * SENSOR_GAIN }
}

export function recentre() {
  neutral = null
  sensor = { x: 0, y: 0 }
}

/** iOS only allows this from inside a tap handler, and only on HTTPS. */
export async function enableMotion(): Promise<'ok' | 'denied' | 'unsupported'> {
  if (typeof DeviceOrientationEvent === 'undefined') return 'unsupported'
  const ios = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
  if (ios.requestPermission && (await ios.requestPermission()) !== 'granted') return 'denied'
  recentre()
  window.addEventListener('deviceorientation', onOrientation)
  return 'ok'
}

/** Where the player wants the board right now. Dragging wins over keys, keys over the sensor. */
export function targetTilt(): Tilt {
  let t = sensor
  if (keys.size) {
    const axis = (plus: string[], minus: string[]) =>
      (plus.some((k) => keys.has(k)) ? MAX_TILT : 0) - (minus.some((k) => keys.has(k)) ? MAX_TILT : 0)
    t = { x: axis(['arrowright', 'd'], ['arrowleft', 'a']), y: axis(['arrowup', 'w'], ['arrowdown', 's']) }
  }
  if (drag) t = drag
  return { x: clamp(t.x, MAX_TILT), y: clamp(t.y, MAX_TILT) }
}

window.addEventListener('keydown', (e) => {
  if (e.key.startsWith('Arrow')) e.preventDefault()
  keys.add(e.key.toLowerCase())
})
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', () => keys.clear())
window.addEventListener('pointerdown', (e) => {
  if (!(e.target instanceof HTMLCanvasElement)) return
  dragFrom = { x: e.clientX, y: e.clientY }
  drag = { x: 0, y: 0 }
})
window.addEventListener('pointermove', (e) => {
  if (!drag) return
  drag = {
    x: ((e.clientX - dragFrom.x) / DRAG_PIXELS) * MAX_TILT,
    y: (-(e.clientY - dragFrom.y) / DRAG_PIXELS) * MAX_TILT,
  }
})
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => (drag = null))
// Turning the screen changes which way is "up", so take a new neutral position.
screen.orientation?.addEventListener('change', recentre)
