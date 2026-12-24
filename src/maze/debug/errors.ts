// A tiny stand-in for the browser console, for phones where you can't open one.
export const errors: string[] = []

function record(kind: string, parts: unknown[]) {
  const text = parts.map((p) => (p instanceof Error ? (p.stack ?? p.message) : String(p))).join(' ')
  errors.push(`${kind}: ${text}`.slice(0, 400))
  if (errors.length > 30) errors.shift()
}

window.addEventListener('error', (e) => record('error', [e.message, `${e.filename}:${e.lineno}`]))
window.addEventListener('unhandledrejection', (e) => record('promise', [e.reason]))
for (const kind of ['error', 'warn'] as const) {
  const original = console[kind].bind(console)
  console[kind] = (...args: unknown[]) => {
    record(kind, args)
    original(...args)
  }
}
