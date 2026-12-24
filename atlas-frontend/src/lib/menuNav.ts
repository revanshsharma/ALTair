// Focus movement for menus and grids. Pure functions so they can be unit tested.

export type GridKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'

// Wraps around at both ends. An empty menu always returns 0.
export function wrapIndex(index: number, count: number): number {
  if (count <= 0) return 0
  return ((index % count) + count) % count
}

// Moves focus by one step in a list.
export function stepFocus(current: number, delta: 1 | -1, count: number): number {
  return wrapIndex(current + delta, count)
}

// Moves focus in a grid with the given number of columns. Left and right move by one,
// up and down move by a whole row. Wraps around the whole list.
export function moveGridFocus(current: number, key: GridKey, count: number, columns: number): number {
  const cols = Math.max(1, Math.floor(columns))
  switch (key) {
    case 'ArrowLeft':
      return wrapIndex(current - 1, count)
    case 'ArrowRight':
      return wrapIndex(current + 1, count)
    case 'ArrowUp':
      return wrapIndex(current - cols, count)
    case 'ArrowDown':
      return wrapIndex(current + cols, count)
  }
}

export function isGridKey(key: string): key is GridKey {
  return key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown'
}
