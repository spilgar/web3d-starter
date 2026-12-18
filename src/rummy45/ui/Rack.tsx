import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Tile } from '../engine/tiles'
import { tileLabel, faceValue } from '../engine/tiles'
import { COLS, type Group, type Rack as RackSlots } from './rackLogic'
import { TileView } from './TileView'

export interface GroupBadge {
  text: string
  valid: boolean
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
  onMove: (from: number, to: number) => void
  onToggle: (id: number) => void
}

interface DragState { id: number; from: number; x: number; y: number; over: number | null }

const DRAG_THRESHOLD = 5

/** A two-row board of slots. Drag tiles anywhere; neighbours form groups that show what they are. */
export function RackBoard({ rack, tiles, selected, groups, badgeFor, canSelect, onMove, onToggle }: Props) {
  const [drag, setDrag] = useState<DragState | null>(null)
  const latest = useRef({ onMove, onToggle, canSelect })
  latest.current = { onMove, onToggle, canSelect }

  const slotAt = (x: number, y: number): number | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const s = el instanceof HTMLElement ? el.dataset.slot : undefined
      if (s !== undefined) return Number(s)
    }
    return null
  }

  const onPointerDown = (e: ReactPointerEvent, id: number, from: number) => {
    if (e.button !== 0) return
    const startX = e.clientX
    const startY = e.clientY
    let moved = false
    let over: number | null = null

    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return
      moved = true
      over = slotAt(ev.clientX, ev.clientY)
      setDrag({ id, from, x: ev.clientX, y: ev.clientY, over })
    }
    const end = (ev: PointerEvent, cancelled: boolean) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      if (moved) {
        if (!cancelled && over !== null) latest.current.onMove(from, over)
        setDrag(null)
      } else if (!cancelled && latest.current.canSelect) {
        latest.current.onToggle(id)
      }
      void ev
    }
    const up = (ev: PointerEvent) => end(ev, false)
    const cancel = (ev: PointerEvent) => end(ev, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  const rows = Math.ceil(rack.length / COLS)
  const dragTile = drag ? tiles.get(drag.id) : undefined
  const groupsByRow = (r: number) => groups.filter((g) => g.row === r)

  return (
    <div className="rack" data-testid="rack">
      {Array.from({ length: rows }, (_, r) => (
        <div className="rack-row" key={r} style={{ gridTemplateColumns: `repeat(${COLS}, var(--slot-w))` }}>
          {Array.from({ length: COLS }, (_, c) => {
            const slot = r * COLS + c
            const id = rack[slot] ?? null
            const t = id === null ? undefined : tiles.get(id)
            const dragging = drag?.id === id
            return (
              <div
                key={slot}
                className={'slot' + (drag?.over === slot ? ' over' : '') + (t ? ' filled' : '')}
                data-slot={slot}
                style={{ gridColumn: c + 1, gridRow: 1 }}
              >
                {t && (
                  <div
                    className={'rack-tile' + (dragging ? ' dragging' : '')}
                    onPointerDown={(e) => onPointerDown(e, t.id, slot)}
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
            return (
              <div
                key={`${r}-${g.col}`}
                className={'badge-bar ' + (badge.valid ? 'valid' : 'invalid')}
                style={{ gridColumn: `${g.col + 1} / span ${g.ids.length}`, gridRow: 2 }}
                data-testid="group-badge"
              >
                <span>{badge.text}</span>
                {badge.action && <button onClick={badge.action.run}>{badge.action.label}</button>}
              </div>
            )
          })}
        </div>
      ))}
      {drag && dragTile && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          <TileView tile={dragTile} onClick={() => {}} />
        </div>
      )}
    </div>
  )
}
