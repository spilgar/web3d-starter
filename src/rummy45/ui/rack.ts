// The rack: a board of slots the player arranges tiles on. Pure functions, so the
// drag-and-drop component only has to call them. Empty slots act as gaps, and
// each run of neighbouring tiles in a row is a "group" (a meld candidate).

import { COLORS, type Tile, isJoker } from '../engine/tiles'

export const COLS = 16
export const ROWS = 2

/** Tile ids by slot, or null for an empty slot. Slot i sits in row floor(i / COLS). */
export type Rack = (number | null)[]

export const emptyRack = (): Rack => Array<number | null>(COLS * ROWS).fill(null)

/**
 * Make the rack match the hand: tiles that left the hand are removed, new tiles
 * go to the first free slot after the last tile (or any free slot if that is full).
 * Tiles already on the rack never move.
 */
export function syncRack(rack: Rack, handIds: number[]): Rack {
  const inHand = new Set(handIds)
  const next = rack.map((id) => (id !== null && inHand.has(id) ? id : null))
  const placed = new Set(next.filter((id): id is number => id !== null))
  let last = -1
  next.forEach((id, i) => { if (id !== null) last = i })
  for (const id of handIds) {
    if (placed.has(id)) continue
    let slot = next.findIndex((v, i) => i > last && v === null)
    if (slot < 0) slot = next.indexOf(null)
    if (slot < 0) { next.push(id); slot = next.length - 1 }
    next[slot] = id
    last = Math.max(last, slot)
  }
  return next
}

/** Move the tile in slot `from` to slot `to`; if `to` is occupied the two swap. */
export function moveTile(rack: Rack, from: number, to: number): Rack {
  if (from === to || from < 0 || to < 0 || to >= rack.length || rack[from] === null) return rack
  const next = rack.slice()
  next[to] = rack[from]
  next[from] = rack[to]
  return next
}

export interface Group {
  ids: number[]
  row: number
  /** Column of the first tile. */
  col: number
}

/** Neighbouring tiles in the same row, split by empty slots. Groups never wrap to the next row. */
export function groupsOf(rack: Rack): Group[] {
  const out: Group[] = []
  const rows = Math.ceil(rack.length / COLS)
  for (let row = 0; row < rows; row++) {
    let cur: Group | null = null
    for (let col = 0; col < COLS; col++) {
      const id = rack[row * COLS + col] ?? null
      if (id === null) { cur = null; continue }
      if (!cur) { cur = { ids: [], row, col }; out.push(cur) }
      cur.ids.push(id)
    }
  }
  return out
}

export type SortMode = 'runs' | 'sets'

/**
 * Sort the whole hand and lay it out with a gap between families: by colour then
 * number for runs, by number then colour for sets. Jokers go last. A family is
 * never split across two rows.
 */
export function autoSort(tiles: Tile[], mode: SortMode): Rack {
  const colorIdx = (t: Tile) => COLORS.indexOf(t.color!)
  const sorted = tiles.slice().sort((a, b) => {
    if (isJoker(a) !== isJoker(b)) return isJoker(a) ? 1 : -1
    return mode === 'runs'
      ? colorIdx(a) - colorIdx(b) || a.num! - b.num!
      : a.num! - b.num! || colorIdx(a) - colorIdx(b)
  })
  const familyOf = (t: Tile) => (isJoker(t) ? 'joker' : mode === 'runs' ? t.color! : String(t.num))
  const families: Tile[][] = []
  for (const t of sorted) {
    const last = families.at(-1)
    if (last && familyOf(last[0]) === familyOf(t)) last.push(t)
    else families.push([t])
  }

  const rack = emptyRack()
  let pos = 0
  for (const fam of families) {
    const col = pos % COLS
    // Start a family on the next row if it would be split by the end of this one.
    if (col > 0 && col + fam.length > COLS) pos += COLS - col
    for (const t of fam) {
      if (pos >= rack.length) rack.push(null)
      // A very long family may still wrap; that is fine, it just becomes two groups.
      rack[pos++] = t.id
    }
    pos++ // gap
  }
  return rack
}
