// The maze is plain text, so you can edit it and see the result immediately.
//   # wall   . floor   S start   O hole   E exit
// One character is one cell, and one cell is one unit of the 3D world.
export const LEVEL_1 = [
  '#########',
  '#O....#E#',
  '#####.#.#',
  '#.....#.#',
  '#.###.#.#',
  '#.#O....#',
  '#.#.#####',
  '#......O#',
  '#####.###',
  '#O....#O#',
  '###.#.#.#',
  '#S..#...#',
  '#########',
]

/** A position on the board. x points right, z points towards the bottom of the screen. */
export type Point = { x: number; z: number }
/** A rectangle of wall: centre plus size, in cells. */
export type Wall = Point & { width: number; depth: number }
export type Level = { width: number; depth: number; walls: Wall[]; holes: Point[]; start: Point; exit: Point }

export function parseLevel(rows: string[]): Level {
  const depth = rows.length
  const width = rows[0].length
  // Cell (column, row) -> world position, with the board centred on the origin.
  const at = (col: number, row: number): Point => ({ x: col - (width - 1) / 2, z: row - (depth - 1) / 2 })

  const walls: Wall[] = []
  const holes: Point[] = []
  let start: Point | undefined
  let exit: Point | undefined

  rows.forEach((line, row) => {
    if (line.length !== width) throw new Error(`Row ${row} has a different length`)
    // Neighbouring wall cells become one long box. Besides being cheaper, this stops the
    // marble from catching on the seams between two colliders as it rolls along a wall.
    for (const run of line.matchAll(/#+/g)) {
      const first = at(run.index, row)
      walls.push({ x: first.x + (run[0].length - 1) / 2, z: first.z, width: run[0].length, depth: 1 })
    }
    ;[...line].forEach((cell, col) => {
      if (cell === 'O') holes.push(at(col, row))
      if (cell === 'S') start = at(col, row)
      if (cell === 'E') exit = at(col, row)
    })
  })

  if (!start || !exit) throw new Error('A level needs one S and one E')
  return { width, depth, walls, holes, start, exit }
}
