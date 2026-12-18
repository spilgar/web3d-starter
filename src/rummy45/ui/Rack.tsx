import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Tile } from '../engine/tiles'
import { faceValue, tileLabel } from '../engine/tiles'
import { type Group, type Rack as RackSlots, moveGroup, moveTile, slotsOfGroup } from './rackLogic'
import { TileView } from './TileView'

export interface GroupBadge {
  text: string
  /** true: valid meld, false: not a meld, null: too small to judge (still draggable). */
  valid: boolean | null
  /** Optional button shown with the badge, e.g. "Meld". */
  action?: { label: string; run: () => void }
}

interface Props {
  rack: RackSlots
  tiles: Map<number, Tile>
  selected: number[]
  groups: Group[]
  badgeFor: (g: Group) => GroupBadge | null
  /** Clicking a tile selects it (only while you can act). Dragging always works. */
  canSelect: boolean
  /** Slots per row. */
  cols: number
  onChange: (next: RackSlots) => void
  onToggle: (id: number) => void
}

type DragState =
  | { kind: 'tile'; id: number; x: number; y: number; over: number | null }
  | { kind: 'group'; ids: number[]; x: number; y: number; preview: { slots: number[]; ok: boolean } | null }

const DRAG_THRESHOLD = 5

/** A two-row board of slots. Drag tiles or whole groups; neighbouring tiles form groups that say what they are. */
export function RackBoard({ rack, tiles, selected, groups, badgeFor, canSelect, cols, onChange, onToggle }: Props) {
  const [drag, setDrag] = useState<DragState | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const latest = useRef({ rack, cols, onChange, onToggle, canSelect })
  latest.current = { rack, cols, onChange, onToggle, canSelect }

  // Slide tiles to their new place after a move (FLIP). Positions are measured inside the
  // scrolling board, so scrolling never looks like movement.
  const nodes = useRef(new Map<number, HTMLElement>())
  const prevPos = useRef(new Map<number, { x: number; y: number }>())
  const dropFrom = useRef(new Map<number, { x: number; y: number }>())
  useLayoutEffect(() => {
    const board = boardRef.current
    if (!board) return
    const box = board.getBoundingClientRect()
    const next = new Map<number, { x: number; y: number }>()
    nodes.current.forEach((el, id) => {
      const r = el.getBoundingClientRect()
      const pos = { x: r.left - box.left + board.scrollLeft, y: r.top - box.top + board.scrollTop }
      next.set(id, pos)
      const landed = dropFrom.current.get(id)
      const old = prevPos.current.get(id)
      let dx = 0
      let dy = 0
      if (landed) {
        // The tile you dropped glides in from where the pointer let go.
        dx = landed.x - (r.left + r.width / 2)
        dy = landed.y - (r.top + r.height / 2)
      } else if (old) {
        dx = old.x - pos.x
        dy = old.y - pos.y
      }
      if (dx || dy) {
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
          { duration: landed ? 140 : 170, easing: 'cubic-bezier(.2,.8,.25,1)' },
        )
      }
    })
    prevPos.current = next
    dropFrom.current.clear()
  })

  /** The slot nearest the pointer, or null when the pointer is well away from the board. */
  const nearestSlot = (x: number, y: number): number | null => {
    const board = boardRef.current
    if (!board) return null
    let best: number | null = null
    let bestD = Infinity
    let slotW = 48
    board.querySelectorAll<HTMLElement>('[data-slot]').forEach((el) => {
      const r = el.getBoundingClientRect()
      slotW = r.width
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2))
      if (d < bestD) { bestD = d; best = Number(el.dataset.slot) }
    })
    return bestD <= slotW * 1.6 ? best : null
  }

  const autoScroll = (x: number) => {
    const board = boardRef.current
    if (!board) return
    const r = board.getBoundingClientRect()
    if (x < r.left + 36) board.scrollLeft -= 14
    else if (x > r.right - 36) board.scrollLeft += 14
  }

  /** Start dragging one tile (ids has one entry) or a whole group (the slots they sit in). */
  const begin = (e: ReactPointerEvent, kind: 'tile' | 'group', ids: number[], slots: number[]) => {
    if (e.button !== 0) return
    e.preventDefault() // no text selection while dragging
    const sx = e.clientX
    const sy = e.clientY
    const startSlot = nearestSlot(sx, sy)
    let px = sx
    let py = sy
    let moved = false
    let over: number | null = null
    let groupNext: RackSlots | null = null

    const move = (ev: PointerEvent) => {
      px = ev.clientX
      py = ev.clientY
      if (!moved && Math.hypot(px - sx, py - sy) < DRAG_THRESHOLD) return
      if (!moved) document.body.style.cursor = 'grabbing'
      moved = true
      autoScroll(px)
      over = nearestSlot(px, py)
      if (kind === 'tile') {
        setDrag({ kind: 'tile', id: ids[0], x: px, y: py, over })
        return
      }
      const delta = over !== null && startSlot !== null ? over - startSlot : null
      groupNext = delta === null ? null : moveGroup(latest.current.rack, slots, delta, latest.current.cols)
      setDrag({
        kind: 'group', ids, x: px, y: py,
        preview: delta === null || delta === 0 ? null : { slots: slots.map((s) => s + delta), ok: groupNext !== null },
      })
    }
    const finish = (cancelled: boolean) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      document.body.style.cursor = ''
      if (!moved) {
        if (!cancelled && kind === 'tile' && latest.current.canSelect) latest.current.onToggle(ids[0])
        return
      }
      if (!cancelled) {
        const next = kind === 'tile' ? (over === null ? null : moveTile(latest.current.rack, slots[0], over, latest.current.cols)) : groupNext
        if (next && next !== latest.current.rack) {
          for (const id of ids) dropFrom.current.set(id, { x: px, y: py })
          latest.current.onChange(next)
        }
      }
      setDrag(null)
    }
    const up = () => finish(false)
    const cancel = () => finish(true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  // Show the rows in use plus one spare, so a phone's 4 x 8 board is not half empty rows.
  let lastRow = 0
  rack.forEach((id, i) => { if (id !== null) lastRow = Math.max(lastRow, Math.floor(i / cols)) })
  const rows = Math.min(Math.ceil(rack.length / cols), Math.max(2, lastRow + 2))
  const dragTiles = drag?.kind === 'tile' ? [tiles.get(drag.id)] : drag?.kind === 'group' ? drag.ids.map((id) => tiles.get(id)) : []
  const movingIds = new Set(drag?.kind === 'tile' ? [drag.id] : drag?.kind === 'group' ? drag.ids : [])
  const previewSlots = drag?.kind === 'group' && drag.preview ? new Set(drag.preview.slots) : null
  const previewOk = drag?.kind === 'group' ? drag.preview?.ok : true
  const groupsByRow = (r: number) => groups.filter((g) => g.row === r)

  return (
    <div className="rack-wrap">
    <div className="rack" data-testid="rack" ref={boardRef} style={{ '--cols': cols } as React.CSSProperties}>
      {Array.from({ length: rows }, (_, r) => (
        <div className="rack-row" key={r} style={{ gridTemplateColumns: `repeat(${cols}, var(--slot-w))` }}>
          {Array.from({ length: cols }, (_, c) => {
            const slot = r * cols + c
            const id = rack[slot] ?? null
            const t = id === null ? undefined : tiles.get(id)
            const hot = (drag?.kind === 'tile' && drag.over === slot) || previewSlots?.has(slot)
            return (
              <div
                key={slot}
                className={'slot' + (t ? ' filled' : '') + (hot ? (previewOk ? ' over' : ' over bad') : '')}
                data-slot={slot}
                style={{ gridColumn: c + 1, gridRow: 1 }}
              >
                {t && (
                  <div
                    className={'rack-tile' + (movingIds.has(t.id) ? ' dragging' : '')}
                    ref={(el) => { if (el) nodes.current.set(t.id, el); else nodes.current.delete(t.id) }}
                    onPointerDown={(e) => begin(e, 'tile', [t.id], [slot])}
                    data-testid={`rack-tile-${t.id}`}
                  >
                    <TileView tile={t} selected={selected.includes(t.id)} onClick={() => {}} title={`${tileLabel(t)} (${faceValue(t)})`} />
                  </div>
                )}
              </div>
            )
          })}
          {groupsByRow(r).map((g) => {
            const badge = badgeFor(g)
            if (!badge) return null
            const kind = badge.valid === null ? 'neutral' : badge.valid ? 'valid' : 'invalid'
            return (
              <div
                key={`${r}-${g.col}`}
                className={'badge-bar ' + kind}
                style={{ gridColumn: `${g.col + 1} / span ${g.ids.length}`, gridRow: 2 }}
                data-testid="group-badge"
                title="Drag to move this whole group"
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return
                  begin(e, 'group', g.ids, slotsOfGroup(g, cols))
                }}
              >
                <span className="grip" aria-hidden>⋮⋮</span>
                {badge.text && <span>{badge.text}</span>}
                {badge.action && <button onClick={badge.action.run}>{badge.action.label}</button>}
              </div>
            )
          })}
        </div>
      ))}
      {drag && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          {dragTiles.map((t) => t && <TileView key={t.id} tile={t} onClick={() => {}} />)}
        </div>
      )}
    </div>
    </div>
  )
}
