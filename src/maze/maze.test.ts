import { describe, expect, it } from 'vitest'
import { LEVEL_1, parseLevel } from './game/level'
import { orientationToTilt } from './game/tiltMath'

describe('level 1', () => {
  it('can be solved without stepping into a hole', () => {
    const cells = LEVEL_1.join('')
    const w = LEVEL_1[0].length
    const seen = new Set([cells.indexOf('S')])
    for (const i of seen) {
      for (const n of [i - 1, i + 1, i - w, i + w]) if ('.E'.includes(cells[n] ?? '#')) seen.add(n)
    }
    expect(seen.has(cells.indexOf('E'))).toBe(true)
  })

  it('merges neighbouring wall cells', () => {
    const level = parseLevel(['###', 'SE#'])
    expect(level.walls).toEqual([
      { x: 0, z: -0.5, width: 3, depth: 1 },
      { x: 1, z: 0.5, width: 1, depth: 1 },
    ])
  })
})

describe('phone orientation', () => {
  it('is level when flat on a table', () => {
    const t = orientationToTilt(0, 0, 0)
    expect(t.x).toBeCloseTo(0)
    expect(t.y).toBeCloseTo(0)
  })
  it('rolls down when the top is raised, and right when the right edge drops', () => {
    expect(orientationToTilt(20, 0, 0).y).toBeLessThan(0)
    expect(orientationToTilt(0, 20, 0).x).toBeGreaterThan(0)
  })
  it('follows the screen when it turns to landscape', () => {
    // Turned 90 degrees anticlockwise, the screen's right side is the bottom of the device,
    // so raising the device's top lowers the screen's right side.
    expect(orientationToTilt(20, 0, 90).x).toBeGreaterThan(0)
    expect(orientationToTilt(20, 0, 270).x).toBeLessThan(0)
  })
})
