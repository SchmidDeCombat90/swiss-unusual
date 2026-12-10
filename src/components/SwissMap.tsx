import { useMemo, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { geoMercator, geoPath, type GeoProjection } from 'd3-geo'
import { feature, mesh } from 'topojson-client'
import type { Feature, Geometry } from 'geojson'
import type { ChTopo } from '../lib/data'

export const MAP_W = 960
export const MAP_H = 610

export interface MapMark { lat: number; lon: number; kind: 'guess' | 'answer' | 'point' }

export interface SwissMapProps {
  topo: ChTopo
  /** couche colorée : cantons ou communes */
  layer: 'cantons' | 'municipalities' | 'none'
  fill?: (id: number) => string
  /** id surlignés (contour rouge) */
  highlight?: number[]
  /** libellé accessible et info-bulle par id */
  label?: (id: number) => string
  marks?: MapMark[]
  line?: [MapMark, MapMark]
  onPick?: (lat: number, lon: number) => void
  onHover?: (id: number | null) => void
  title: string
  children?: ReactNode
}

export function useProjection(topo: ChTopo): GeoProjection {
  return useMemo(() => {
    const country = feature(topo, topo.objects.country)
    return geoMercator().fitExtent([[8, 8], [MAP_W - 8, MAP_H - 8]], country)
  }, [topo])
}

export function SwissMap({ topo, layer, fill, highlight = [], label, marks = [], line, onPick, onHover, title, children }: SwissMapProps) {
  const projection = useProjection(topo)
  const path = useMemo(() => geoPath(projection), [projection])
  const svgRef = useRef<SVGSVGElement>(null)

  const shapes = useMemo(() => {
    if (layer === 'none') return []
    const fc = feature(topo, topo.objects[layer])
    return fc.features.map((f: Feature<Geometry>) => ({ id: Number(f.id), d: path(f) ?? '' }))
  }, [topo, layer, path])
  const country = useMemo(() => path(feature(topo, topo.objects.country)) ?? '', [topo, path])
  const cantonBorders = useMemo(() => path(mesh(topo, topo.objects.cantons, (a, b) => a !== b)) ?? '', [topo, path])
  const lakes = useMemo(() => path(feature(topo, topo.objects.lakes)) ?? '', [topo, path])
  const hl = new Set(highlight)

  function toLatLon(e: MouseEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg) return null
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    const ll = projection.invert?.([p.x, p.y])
    return ll ? { lon: ll[0], lat: ll[1] } : null
  }

  const proj = (m: { lat: number; lon: number }) => projection([m.lon, m.lat]) ?? [0, 0]

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      width="100%"
      role={onPick ? 'application' : 'img'}
      aria-label={title}
      tabIndex={onPick ? 0 : undefined}
      style={{ display: 'block', cursor: onPick ? 'crosshair' : 'default', touchAction: 'manipulation' }}
      onClick={onPick ? (e) => { const ll = toLatLon(e); if (ll) onPick(ll.lat, ll.lon) } : undefined}
      onKeyDown={onPick ? (e: KeyboardEvent) => keyPick(e, marks, onPick) : undefined}
    >
      <title>{title}</title>
      <path d={country} fill="var(--al-soft, #f2f2f2)" stroke="none" />
      {shapes.map((s) => (
        <path
          key={s.id}
          d={s.d}
          fill={fill ? fill(s.id) : 'transparent'}
          stroke={layer === 'municipalities' ? 'rgba(255,255,255,.55)' : '#fff'}
          strokeWidth={layer === 'municipalities' ? 0.3 : 1}
          onMouseEnter={onHover ? () => onHover(s.id) : undefined}
          onMouseLeave={onHover ? () => onHover(null) : undefined}
        >
          {label ? <title>{label(s.id)}</title> : null}
        </path>
      ))}
      <path d={lakes} fill="#cfdde6" stroke="none" />
      <path d={cantonBorders} fill="none" stroke={layer === 'cantons' ? '#fff' : '#9a9a9a'} strokeWidth={layer === 'cantons' ? 1.5 : 0.8} />
      <path d={country} fill="none" stroke="#000" strokeWidth={1.5} />
      {shapes.filter((s) => hl.has(s.id)).map((s) => (
        <path key={`hl-${s.id}`} d={s.d} fill="none" stroke="var(--al-accent, #eb0000)" strokeWidth={3} />
      ))}
      {line ? (
        <line x1={proj(line[0])[0]} y1={proj(line[0])[1]} x2={proj(line[1])[0]} y2={proj(line[1])[1]} stroke="#000" strokeWidth={2} strokeDasharray="6 6" />
      ) : null}
      {marks.map((m, i) => {
        const [x, y] = proj(m)
        if (m.kind === 'answer') return <circle key={i} cx={x} cy={y} r={9} fill="var(--al-accent, #eb0000)" stroke="#fff" strokeWidth={2} />
        if (m.kind === 'guess') return <circle key={i} cx={x} cy={y} r={9} fill="#fff" stroke="#000" strokeWidth={3} />
        return <circle key={i} cx={x} cy={y} r={6} fill="#000" stroke="#fff" strokeWidth={2} />
      })}
      {children}
    </svg>
  )
}

/** Au clavier : les flèches déplacent le dernier repère « guess » d'environ 5 km, Entrée valide. */
function keyPick(e: KeyboardEvent, marks: MapMark[], onPick: (lat: number, lon: number) => void) {
  const g = [...marks].reverse().find((m) => m.kind === 'guess') ?? { lat: 46.8, lon: 8.23 }
  const step = e.shiftKey ? 0.2 : 0.05
  const moves: Record<string, [number, number]> = { ArrowUp: [step, 0], ArrowDown: [-step, 0], ArrowLeft: [0, -step * 1.4], ArrowRight: [0, step * 1.4] }
  const mv = moves[e.key]
  if (mv) {
    e.preventDefault()
    onPick(g.lat + mv[0], g.lon + mv[1])
  }
}
