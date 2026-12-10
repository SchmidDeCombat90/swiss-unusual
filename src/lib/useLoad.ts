import { useEffect, useState } from 'react'

export type Load<T> = { status: 'loading' } | { status: 'ok'; data: T } | { status: 'error'; error: string }

/** Charge une donnée une fois au montage, puis toutes les `refreshMs` si donné. */
export function useLoad<T>(fn: () => Promise<T>, refreshMs?: number): Load<T> {
  const [state, setState] = useState<Load<T>>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    const run = () =>
      fn()
        .then((data) => alive && setState({ status: 'ok', data }))
        .catch((e: unknown) => alive && setState({ status: 'error', error: String(e) }))
    run()
    const id = refreshMs ? setInterval(run, refreshMs) : undefined
    return () => {
      alive = false
      if (id) clearInterval(id)
    }
    // fn est une fonction stable définie au niveau du module
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return state
}
