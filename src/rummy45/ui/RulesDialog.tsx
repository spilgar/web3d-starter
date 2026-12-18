import { useState } from 'react'
import type { RuleConfig } from '../engine/game'

const SEEN_KEY = 'rummy45:tip:v1'

export function RulesDialog({ rules, onClose }: { rules: RuleConfig; onClose: () => void }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog rules" onClick={(e) => e.stopPropagation()}>
        <h2>How to play</h2>
        <h3>Your turn</h3>
        <p>Draw from the stock (or take a discard), meld if you can, then discard one tile. Drag tiles, or tap to select.</p>
        <h3>Opening</h3>
        <p>
          Your first meld needs {rules.openingPoints} points{rules.openingNeedsRun ? ' and at least one run' : ''}. For opening, tiles count:
        </p>
        <ul>
          <li>2 to 9 = 5 points</li>
          <li>10 to 13 = 10 points</li>
          <li>Ace = 5 in a low run (A-2-3), 10 in a high run (Q-K-A), 25 in a set</li>
          <li>Joker = the tile it replaces</li>
        </ul>
        <p>The Open button appears on the table once your selected tiles are enough.</p>
        <h3>Melds</h3>
        <p>A run is 3 or more consecutive tiles of one colour. A set is 3 or 4 tiles of the same number in different colours. After opening you can add to any meld and swap a joker for the real tile.</p>
        <h3>Discard pile</h3>
        <p>Before you open you may take only the last discard. After opening you may take any discard except the very first, along with every tile above it. A tile you take must be melded that turn.</p>
        <h3>Ending a round</h3>
        <p>Close by melding or discarding your last tile: +{rules.closeBonus} points. The trump tile (atu) shown at the top is worth +{rules.trumpBonus}. Everyone else loses the face value of the tiles left in hand, and melded tiles count at face value.</p>
        <div className="dialog-actions"><button className="primary" onClick={onClose}>Got it</button></div>
      </div>
    </div>
  )
}

/** One-time hint shown above the table on the first game. */
export function FirstRunTip({ onRules }: { onRules: () => void }) {
  const [open, setOpen] = useState(() => { try { return !localStorage.getItem(SEEN_KEY) } catch { return false } })
  if (!open) return null
  const dismiss = () => { try { localStorage.setItem(SEEN_KEY, '1') } catch { /* ignore */ } setOpen(false) }
  return (
    <div className="tip" role="note">
      <span>Drag tiles to arrange them, onto the table to meld, or onto the discard pile to finish your turn. Opening needs 45 points and a run.</span>
      <button onClick={onRules}>Rules</button>
      <button onClick={dismiss} aria-label="Dismiss">✕</button>
    </div>
  )
}
