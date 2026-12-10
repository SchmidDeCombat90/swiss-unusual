import { useMemo, useState } from 'react'
import { Button, Field, GridItem, Input, Typography } from 'alpina-ui'
import { fmt0, fmt1 } from '../lib/api'
import { CANTON_ABBR, CANTON_NAME, dateFr, loadCommunes, loadSwissVotes, loadTopo, loadVoteCommunes, type ChTopo, type SwissVote } from '../lib/data'
import { useLoad } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'
import { SwissMap } from '../components/SwissMap'

// Cantons romands (Fribourg et Valais bilingues inclus) et cantons alémaniques ; le Tessin est à part.
const ROMAND = [10, 22, 23, 24, 25, 26]
const TICINO = 21
const isAlemanic = (id: number) => !ROMAND.includes(id) && id !== TICINO

function avg(xs: (number | null)[]) {
  const v = xs.filter((x): x is number => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}
/** Écart en points : moyenne des cantons romands − moyenne des cantons alémaniques */
function gap(v: SwissVote): number | null {
  const r = avg(ROMAND.map((id) => v.c[id - 1]))
  const a = avg(v.c.map((p, i) => (isAlemanic(i + 1) ? p : null)))
  return r == null || a == null ? null : r - a
}

// Rouge pour le non, encre pour le oui ; plus le résultat est net, plus la teinte est foncée.
function color(p: number | null): string {
  if (p == null) return '#d9d9d6'
  const t = Math.min(1, Math.abs(p - 50) / 30)
  const base = p >= 50 ? [0, 0, 0] : [235, 0, 0]
  const light = [236, 236, 232]
  const k = 0.18 + 0.82 * t
  const c = base.map((b, i) => Math.round(light[i] + (b - light[i]) * k))
  return `rgb(${c.join(',')})`
}

const all = () => Promise.all([loadSwissVotes(), loadTopo()])
const communeNames = () => loadCommunes().then((f) => new Map(f.communes.map((c) => [c.id, c.name])))

export function Votes() {
  const data = useLoad(all)
  return (
    <Section id="votes">
      <SectionHead num="06" title="Le Röstigraben, votation par votation" aside="Swissvotes et OFS" />
      <GridItem small={4} medium={8} large={12}>
        <Shown load={data}>{([v, t]) => <Explorer votes={v.filter((x) => x.c.some((p) => p != null))} topo={t} />}</Shown>
      </GridItem>
    </Section>
  )
}

function Explorer({ votes, topo }: { votes: SwissVote[]; topo: ChTopo }) {
  // Au chargement : une votation marquante au hasard (gros Röstigraben, record, ou l'une des plus récentes)
  const [i, setI] = useState(() => {
    const gaps = votes.map((x, idx) => ({ idx, g: Math.abs(gap(x) ?? 0) })).sort((a, b) => b.g - a.g).slice(0, 40).map((x) => x.idx)
    const recent = votes.slice(-12).map((_, k) => votes.length - 12 + k)
    const extremes = votes.map((x, idx) => ({ idx, ch: x.ch })).sort((a, b) => a.ch - b.ch)
    const pool = [...gaps, ...recent, ...extremes.slice(0, 10).map((x) => x.idx), ...extremes.slice(-10).map((x) => x.idx)]
    return pool[Math.floor(Math.random() * pool.length)]
  })
  const [hover, setHover] = useState<number | null>(null)
  const [mode, setMode] = useState<'cantons' | 'communes'>('cantons')
  const names = useLoad(communeNames)
  const [search, setSearch] = useState('')
  const v = votes[i]
  const g = gap(v)
  const byCommune = mode === 'communes' && v.o != null
  const vc = useLoad(() => (v.o != null ? loadVoteCommunes(v.o) : Promise.resolve({} as Record<string, number>)), undefined, [v.o])
  const vcData = vc.status === 'ok' ? vc.data : null
  const nameOf = (id: number) => (names.status === 'ok' ? names.data.get(id) : undefined) ?? `Commune ${id}`

  const biggest = useMemo(
    () => votes.map((x, idx) => ({ idx, g: gap(x) })).filter((x): x is { idx: number; g: number } => x.g != null)
      .sort((a, b) => Math.abs(b.g) - Math.abs(a.g)).slice(0, 6),
    [votes],
  )
  const matches = useMemo(() => {
    const s = search.trim().toLowerCase()
    if (s.length < 3) return []
    return votes.map((x, idx) => ({ x, idx })).filter(({ x }) => x.t.toLowerCase().includes(s)).slice(-8).reverse()
  }, [search, votes])

  const hv = hover != null && hover <= 26 ? v.c[hover - 1] : null
  const sortedCantons = v.c.map((p, k) => ({ id: k + 1, p })).filter((x) => x.p != null).sort((a, b) => b.p! - a.p!)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--al-space-8)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-8)' }}>
        <div style={{ flex: '2 1 32rem', minWidth: 0, position: 'relative' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-3)', alignItems: 'center', marginBottom: 'var(--al-space-3)' }}>
            <div className="seg" role="group" aria-label="Niveau de la carte">
              <button type="button" aria-pressed={!byCommune} onClick={() => { setMode('cantons'); setHover(null) }}>Cantons</button>
              <button type="button" aria-pressed={byCommune} disabled={v.o == null} onClick={() => { setMode('communes'); setHover(null) }}>Communes</button>
            </div>
            {v.o == null ? <Typography variant="caption" className="muted">Résultats par commune disponibles depuis 1981.</Typography> : null}
          </div>
          <div className="map-card">
            {byCommune ? (
              <SwissMap topo={topo} layer="municipalities" fill={(id) => color(vcData ? vcData[id] ?? null : null)}
                label={(id) => `${nameOf(id)} : ${vcData?.[id] != null ? `${fmt1(vcData[id])} % de oui` : 'pas de résultat'}`}
                onHover={setHover}
                title={`Carte des communes, votation du ${dateFr(v.d)} : ${v.t}`} />
            ) : (
              <SwissMap topo={topo} layer="cantons" fill={(id) => color(v.c[id - 1])}
                label={(id) => `${CANTON_NAME[id - 1]} : ${v.c[id - 1] != null ? `${fmt1(v.c[id - 1]!)} % de oui` : 'pas de résultat'}`}
                onHover={setHover} highlight={hover ? [hover] : []}
                title={`Carte des cantons, votation du ${dateFr(v.d)} : ${v.t}`} />
            )}
            <div className="map-legend" aria-hidden="true">
              <span><i style={{ background: color(80) }} />oui net</span>
              <span><i style={{ background: color(55) }} />oui de justesse</span>
              <span><i style={{ background: color(45) }} />non de justesse</span>
              <span><i style={{ background: color(20) }} />non net</span>
              {hover ? (
                <strong>
                  {byCommune
                    ? `${nameOf(hover)} : ${vcData?.[hover] != null ? `${fmt1(vcData[hover])} % de oui` : '—'}`
                    : `${CANTON_NAME[hover - 1]} : ${hv != null ? `${fmt1(hv)} % de oui` : '—'}`}
                </strong>
              ) : null}
            </div>
          </div>
        </div>
        <div style={{ flex: '1 1 18rem', display: 'flex', flexDirection: 'column', gap: 'var(--al-space-4)' }}>
          <Typography variant="caption">{dateFr(v.d)} · objet n° {v.n}</Typography>
          <Typography as="h3" variant="heading">{v.t}</Typography>
          <div style={{ display: 'flex', gap: 'var(--al-space-6)', flexWrap: 'wrap' }}>
            <div>
              <p className="big">{fmt1(v.ch)} %</p>
              <Typography variant="caption">de oui · {v.ok ? 'accepté' : 'refusé'}</Typography>
            </div>
            <div>
              <p className="big" style={{ color: g != null && Math.abs(g) >= 10 ? 'var(--al-accent)' : undefined }}>{g != null ? `${g >= 0 ? '+' : '−'}${fmt0(Math.abs(g))}` : '—'}</p>
              <Typography variant="caption">points d'écart romands − alémaniques</Typography>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--al-space-2)' }}>
            <label htmlFor="vote-range"><Typography variant="label">Remonter le temps ({votes[0].d.slice(0, 4)}–{votes.at(-1)!.d.slice(0, 4)})</Typography></label>
            <input id="vote-range" type="range" min={0} max={votes.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))}
              aria-valuetext={`${dateFr(v.d)}, ${v.t}`} style={{ width: '100%', accentColor: 'var(--al-ink)' }} />
            <div style={{ display: 'flex', gap: 'var(--al-space-2)' }}>
              <Button variant="outline" size="sm" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>Précédente</Button>
              <Button variant="outline" size="sm" onClick={() => setI(Math.min(votes.length - 1, i + 1))} disabled={i === votes.length - 1}>Suivante</Button>
              <Button variant="ghost" size="sm" onClick={() => setI(Math.floor(Math.random() * votes.length))}>Au hasard</Button>
            </div>
          </div>
          <Field label="Chercher une votation" description="Par exemple : avions, vache, minarets">
            {(control) => <Input {...control} value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />}
          </Field>
          {matches.length ? (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--al-space-1)' }}>
              {matches.map(({ x, idx }) => (
                <li key={idx}><Button variant="ghost" size="sm" onClick={() => setI(idx)}>{x.d.slice(0, 4)} · {x.t}</Button></li>
              ))}
            </ul>
          ) : search.trim().length >= 3 ? <Typography variant="caption">Aucune votation trouvée.</Typography> : null}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 22rem), 1fr))', gap: 'var(--al-space-8)' }}>
        <div>
          <Typography as="h3" variant="label" style={{ display: 'block', marginBottom: 'var(--al-space-3)' }}>Les plus gros Röstigraben</Typography>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {biggest.map(({ idx, g: gg }) => (
              <li key={idx} style={{ borderBottom: '1px solid var(--al-line)', padding: 'var(--al-space-2) 0', display: 'flex', gap: 'var(--al-space-3)', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 650, minWidth: '3.5rem', fontVariantNumeric: 'tabular-nums' }}>{gg >= 0 ? '+' : '−'}{fmt0(Math.abs(gg))} pts</span>
                <Button variant="ghost" size="sm" onClick={() => setI(idx)}>{votes[idx].d.slice(0, 4)} · {votes[idx].t}</Button>
              </li>
            ))}
          </ol>
        </div>
        <details>
          <summary style={{ cursor: 'pointer' }}><Typography variant="label">Résultats par canton (tableau)</Typography></summary>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 'var(--al-space-3)', fontVariantNumeric: 'tabular-nums' }}>
            <thead><tr><th scope="col" style={{ textAlign: 'left' }}>Canton</th><th scope="col" style={{ textAlign: 'right' }}>Oui</th></tr></thead>
            <tbody>
              {sortedCantons.map((x) => (
                <tr key={x.id} style={{ borderTop: '1px solid var(--al-line)' }}>
                  <td>{CANTON_NAME[x.id - 1]} ({CANTON_ABBR[x.id - 1]})</td>
                  <td style={{ textAlign: 'right' }}>{fmt1(x.p!)} %</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
      <Typography variant="caption" className="muted">
        Écart = moyenne des 6 cantons romands (dont Fribourg et Valais, bilingues) moins moyenne des 19 cantons alémaniques ; le Tessin n'est pas compté. Les cantons ont le même poids, quelle que soit leur population.
      </Typography>
    </div>
  )
}
