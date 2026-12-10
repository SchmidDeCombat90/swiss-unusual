import { useEffect, useState, type DependencyList } from 'react'

export type Load<T> = { status: 'loading' } | { status: 'ok'; data: T } | { status: 'error'; error: string }

/**
 * Charge une donnée au montage et quand `deps` change, puis toutes les `refreshMs` si donné.
 * Pendant un rechargement dû à `deps`, l'ancienne valeur est remplacée par l'état « loading ».
 */
export function useLoad<T>(fn: () => Promise<T>, refreshMs?: number, deps: DependencyList = []): Load<T> {
  const [state, setState] = useState<Load<T>>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    const run = () =>
      fn()
        .then((data) => alive && setState({ status: 'ok', data }))
        .catch((e: unknown) => alive && setState({ status: 'error', error: String(e) }))
    setState({ status: 'loading' })
    run()
    const id = refreshMs ? setInterval(run, refreshMs) : undefined
    return () => {
      alive = false
      if (id) clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}
