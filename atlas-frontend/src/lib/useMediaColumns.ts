import { useEffect, useState } from 'react'

// Column count for tile grids: 2 on phones, 4 on tablets and desktops.
export function useMediaColumns(): number {
  const query = (): number =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches ? 2 : 4
  const [columns, setColumns] = useState<number>(query)

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 639px)')
    const onChange = () => setColumns(mql.matches ? 2 : 4)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  return columns
}
