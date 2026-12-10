import { useMemo } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { FeatureCollection } from 'geojson'
import type { ChTopo } from '../lib/data'

export interface Pt { lat: number; lon: number; color: string; label?: string | null }

/** Plan d'une ou plusieurs communes (contours OFS) avec des points dessus. */
export function PointsMap({ topo, communes, points, title, height = 300 }: {
  topo: ChTopo
  communes: number[]
  points: Pt[]
  title: string
  height?: number
}) {
  const W = 400
  const { shapes, proj } = useMemo(() => {
    const all = feature(topo, topo.objects.municipalities)
    const set = new Set(communes)
    const fc: FeatureCollection = { type: 'FeatureCollection', features: all.features.filter((f) => set.has(Number(f.id))) }
    const projection = geoMercator().fitExtent([[6, 6], [W - 6, height - 6]], fc)
    const path = geoPath(projection)
    return { shapes: fc.features.map((f) => ({ id: Number(f.id), d: path(f) ?? '' })), proj: projection }
  }, [topo, communes, height])

  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label={title} style={{ display: 'block' }}>
      <title>{title}</title>
      {shapes.map((s) => <path key={s.id} d={s.d} fill="#f0f0ed" stroke="#9a9a9a" strokeWidth={1} />)}
      {points.map((p, i) => {
        const xy = proj([p.lon, p.lat])
        if (!xy) return null
        return (
          <circle key={i} cx={xy[0]} cy={xy[1]} r={3.2} fill={p.color} stroke="#fff" strokeWidth={0.8}>
            {p.label ? <title>{p.label}</title> : null}
          </circle>
        )
      })}
    </svg>
  )
}
