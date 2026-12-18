import { describe, expect, it } from 'vitest'
import type { Tile } from '../engine/tiles'
import { COLS, autoSort, emptyRack, groupsOf, moveTile, syncRack } from './rackLogic'

const tile = (id: number, color: Tile['color'], num: number | null): Tile => ({ id, color, num })

describe('syncRack', () => {
  it('places a new hand from the left', () => {
    const r = syncRack(emptyRack(), [10, 11, 12])
    expect(r.slice(0, 4)).toEqual([10, 11, 12, null])
  })
  it('keeps tiles where the player put them, drops tiles that left, appends new ones', () => {
    let r = syncRack(emptyRack(), [1, 2, 3])
    r = moveTile(r, 0, 5) // 1 goes to slot 5, slot 0 is now empty
    r = syncRack(r, [1, 3, 4]) // 2 left the hand, 4 arrived
    expect(r[5]).toBe(1)
    expect(r[2]).toBe(3)
    expect(r[1]).toBeNull()
    expect(r[6]).toBe(4) // after the last tile, not in the gap
  })
  it('falls back to any free slot when the end is full', () => {
    const full = emptyRack().map((_, i) => (i >= 30 ? 100 + i : null))
    const r = syncRack(full, [130, 131, 7])
    expect(r.filter((x) => x === 7)).toHaveLength(1)
    expect(r.indexOf(7)).toBe(0)
  })
})

describe('moveTile', () => {
  it('moves into an empty slot and swaps with an occupied one', () => {
    let r = syncRack(emptyRack(), [1, 2, 3])
    r = moveTile(r, 0, 9)
    expect(r[0]).toBeNull()
    expect(r[9]).toBe(1)
    r = moveTile(r, 9, 1) // swap with tile 2
    expect(r[9]).toBe(2)
    expect(r[1]).toBe(1)
  })
  it('ignores empty or identical sources', () => {
    const r = syncRack(emptyRack(), [1])
    expect(moveTile(r, 4, 5)).toBe(r)
    expect(moveTile(r, 0, 0)).toBe(r)
  })
})

describe('groupsOf', () => {
  it('splits on gaps and at row ends', () => {
    const r = emptyRack()
    ;[0, 1, 2].forEach((s, i) => (r[s] = i + 1))
    ;[5, 6].forEach((s, i) => (r[s] = 10 + i))
    r[COLS - 1] = 20 // last column of row 0
    r[COLS] = 21 // first column of row 1: different row, so a different group
    const gs = groupsOf(r)
    expect(gs.map((g) => g.ids)).toEqual([[1, 2, 3], [10, 11], [20], [21]])
    expect(gs[3].row).toBe(1)
    expect(gs[1].col).toBe(5)
  })
})

describe('autoSort', () => {
  const hand = [tile(1, 'blue', 5), tile(2, 'red', 7), tile(3, 'red', 3), tile(4, 'blue', 5), tile(5, null, null), tile(6, 'red', 4)]
  it('groups by colour with gaps for runs, jokers last', () => {
    const gs = groupsOf(autoSort(hand, 'runs'))
    expect(gs.map((g) => g.ids)).toEqual([[3, 6, 2], [1, 4], [5]])
  })
  it('groups by number for sets', () => {
    const gs = groupsOf(autoSort(hand, 'sets'))
    expect(gs.map((g) => g.ids)).toEqual([[3], [6], [1, 4], [2], [5]])
  })
  it('keeps every tile exactly once', () => {
    const r = autoSort(hand, 'runs').filter((x) => x !== null)
    expect(r.sort()).toEqual([1, 2, 3, 4, 5, 6])
  })
  it('does not split a family across rows when it fits on the next one', () => {
    const many = Array.from({ length: 20 }, (_, i) => tile(i, i < 10 ? 'red' : 'blue', (i % 10) + 1))
    const gs = groupsOf(autoSort(many, 'runs'))
    expect(gs.map((g) => g.ids.length)).toEqual([10, 10])
    expect(gs[1].row).toBe(1)
  })
})
