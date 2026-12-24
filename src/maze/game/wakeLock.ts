// You don't touch the screen while tilting, so ask the phone not to dim it.
let asked = false

export function keepScreenAwake() {
  const request = () => navigator.wakeLock?.request('screen').catch(() => {})
  request()
  if (asked) return
  asked = true
  // The lock is dropped when the tab goes to the background.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && request())
}
