// The phone's orientation, turned into "which way is downhill on the screen".
//
// iOS reports two Euler angles (in degrees): beta rotates around the phone's left-right
// axis, gamma around its bottom-top axis. Using those angles directly gets confusing, so
// we convert them into the direction of gravity as seen by the phone: a unit vector with
// x = towards the right edge, y = towards the top edge, z = out of the screen.

export type Tilt = { x: number; y: number } // radians; +x = right side down, +y = top side down

const RAD = Math.PI / 180

export function orientationToTilt(beta: number, gamma: number, screenAngle: number): Tilt {
  const b = beta * RAD
  const g = gamma * RAD
  let gx = Math.cos(b) * Math.sin(g)
  let gy = -Math.sin(b)
  const gz = -Math.cos(b) * Math.cos(g)

  // The sensor axes are glued to the device; the screen's "right" and "up" are not.
  if (screenAngle === 90) [gx, gy] = [-gy, gx]
  else if (screenAngle === 270 || screenAngle === -90) [gx, gy] = [gy, -gx]
  else if (screenAngle === 180) [gx, gy] = [-gx, -gy]

  return { x: Math.asin(clamp(gx, 1)), y: Math.atan2(gy, -gz) }
}

export function clamp(value: number, limit: number) {
  return Math.min(limit, Math.max(-limit, value))
}
