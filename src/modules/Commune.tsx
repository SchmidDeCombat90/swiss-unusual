import { useEffect, useMemo, useState } from 'react'
import { Button, Field, GridItem, Input, Typography } from 'alpina-ui'
import { getJSON, fmt0, fmt1 } from '../lib/api'
import {
  CANTON_ABBR, dateFr, km, loadCommunes, loadQuakes, loadRaclette, loadTopo, loadVotes, nearest,
  type Commune as C, type CommunesFile, type Quake, type Raclette, type VotesFile, type ChTopo,
} from '../lib/data'
import { useLoad } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'
import { SwissMap } from '../components/SwissMap'

const all = () => Promise.all([loadCommunes(), loadVotes(), loadQuakes(), loadRaclette()])

export function Commune() {
  const data = useLoad(all)
  const topo = useLoad(loadTopo)
  return (
    <Section id="commune">
      <SectionHead num="02" title="Ta commune en 30 secondes" />
      <GridItem small={4} medium={8} large={12}>
        <Shown load={data}>{([c, v, q, r]) => <Fiche communes={c} votes={v} quakes={q} raclettes={r} topo={topo.status === 'ok' ? topo.data : null} />}</Shown>
      </GridItem>
    </Section>
  )
}

function Fiche({ communes, votes, quakes, raclettes, topo }: { communes: CommunesFile; votes: VotesFile; quakes: Quake[]; raclettes: Raclette[]; topo: ChTopo | null }) {
  const byName = useMemo(() => new Map(communes.communes.map((c) => [c.name.toLowerCase(), c])), [communes])
  const find = (name: string) => byName.get(name.trim().toLowerCase()) ?? byName.get(name.trim().toLowerCase().replace(/^berne$/, 'bern'))
  // Commune demandée dans l'adresse (?commune=Gland), sinon une ville de plus de 10 000 habitants au hasard
  const [current, setCurrent] = useState<C | null>(() => {
    const asked = find(new URLSearchParams(location.search).get('commune') ?? '')
    if (asked) return asked
    const towns = communes.communes.filter((c) => (c.pop ?? 0) >= 10000)
    return towns.length ? towns[Math.floor(Math.random() * towns.length)] : find('Bern') ?? communes.communes[0]
  })
  const [query, setQuery] = useState(current?.name ?? '')
  const [error, setError] = useState<string | undefined>()
  const [copied, setCopied] = useState(false)

  function show(c: C) {
    setCurrent(c)
    setError(undefined)
    setCopied(false)
    history.replaceState(null, '', `?commune=${encodeURIComponent(c.name)}#commune`)
  }
  function choose(name: string) {
    const c = find(name)
    if (c) show(c)
    else setError('Commune introuvable. Choisis un nom dans la liste.')
  }
  function random() {
    const c = communes.communes[Math.floor(Math.random() * communes.communes.length)]
    setQuery(c.name)
    show(c)
  }
  async function share() {
    const url = `${location.origin}${location.pathname}?commune=${encodeURIComponent(current?.name ?? '')}#commune`
    try {
      if (navigator.share) await navigator.share({ title: `${current?.name} en 30 secondes`, url })
      else { await navigator.clipboard.writeText(url); setCopied(true) }
    } catch { /* partage annulé */ }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--al-space-8)' }}>
      <form
        onSubmit={(e) => { e.preventDefault(); choose(query) }}
        style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-3)', alignItems: 'flex-end' }}
      >
        <div style={{ flex: '1 1 18rem', maxWidth: '28rem' }}>
          <Field label="Commune" description={`${communes.communes.length} communes, état 2026`} error={error}>
            {(control) => (
              <Input {...control} list="communes-list" value={query} autoComplete="off"
                onChange={(e) => { setQuery(e.target.value); if (byName.has(e.target.value.toLowerCase())) choose(e.target.value) }} />
            )}
          </Field>
          <datalist id="communes-list">
            {communes.communes.map((c) => <option key={c.id} value={c.name}>{CANTON_ABBR[c.canton - 1]}</option>)}
          </datalist>
        </div>
        <Button type="submit">Voir la fiche</Button>
        <Button type="button" variant="outline" onClick={random}>Au hasard</Button>
        <Button type="button" variant="ghost" onClick={share}>{copied ? 'Lien copié' : 'Partager la fiche'}</Button>
      </form>
      {current ? <Card c={current} communes={communes} votes={votes} quakes={quakes} raclettes={raclettes} topo={topo} /> : null}
    </div>
  )
}

interface RiverLoc { details: { name: string; 'water-body-name': string; 'water-body-type': string; lat: number; lon: number } }
const rivers = () =>
  Promise.all([
    getJSON<{ payload: Record<string, RiverLoc> }>('https://api.existenz.ch/apiv1/hydro/locations'),
    getJSON<{ payload: { loc: string; val: number }[] }>('https://api.existenz.ch/apiv1/hydro/latest?parameters=temperature'),
  ]).then(([l, t]) => t.payload.map((x) => ({ ...l.payload[x.loc]?.details, temp: x.val })).filter((x) => x.lat != null))

function Card({ c, communes, votes, quakes, raclettes, topo }: { c: C; communes: CommunesFile; votes: VotesFile; quakes: Quake[]; raclettes: Raclette[]; topo: ChTopo | null }) {
  const riverList = useLoad(rivers)
  const [species, setSpecies] = useState<{ n: number; obs: number } | 'loading' | 'error'>('loading')
  useEffect(() => {
    let alive = true
    setSpecies('loading')
    getJSON<{ count: number; facets: { counts: unknown[] }[] }>(
      `https://api.gbif.org/v1/occurrence/search?geoDistance=${c.lat},${c.lon},5km&limit=0&facet=speciesKey&facetLimit=1000`,
    ).then((j) => alive && setSpecies({ n: j.facets[0]?.counts.length ?? 0, obs: j.count }), () => alive && setSpecies('error'))
    return () => { alive = false }
  }, [c])

  const v = votes.communes[c.id]
  const near30 = quakes.filter((q) => km(c.lat, c.lon, q[1], q[2]) <= 30)
  const strongest = near30.reduce<Quake | null>((a, b) => (!a || b[3] > a[3] ? b : a), null)
  const latest = near30.at(-1) ?? null
  const racF = nearest(raclettes.filter((r) => r.kind !== 'swiss'), c.lat, c.lon, (r) => [r.lat, r.lon])
  const racS = nearest(raclettes.filter((r) => r.kind === 'swiss'), c.lat, c.lon, (r) => [r.lat, r.lon])
  const change = c.price != null && c.pricePrev ? ((c.price - c.pricePrev) / c.pricePrev) * 100 : null
  const vote = (i: number) => votes.votes[i]

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))', gap: 'var(--al-space-8)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--al-space-4)' }}>
        <Typography as="h3" variant="poster">{c.name}</Typography>
        <Typography variant="lead">Canton {CANTON_ABBR[c.canton - 1]} · n° OFS {c.id}{c.pop ? ` · ${fmt0(c.pop)} habitants` : ''}</Typography>
        {topo ? (
          <div className="map-card">
            <SwissMap topo={topo} layer="none" title={`Position de ${c.name} en Suisse`} marks={[{ lat: c.lat, lon: c.lon, kind: 'answer' }]} />
          </div>
        ) : null}
      </div>
      <div className="tiles">
        <div className="tile">
          <Typography variant="caption">Électricité {communes.priceYear}</Typography>
          <div className="big">{c.price != null ? `${fmt1(c.price)} ct` : '—'}</div>
          <Typography variant="caption" className="muted">
            {c.rank ? `${c.rank === 1 ? 'la moins chère' : `${fmt0(c.rank)}e sur ${fmt0(communes.ranked)}`} · médiane ${fmt1(communes.median)} ct/kWh` : ''}
            {change != null ? ` · ${change >= 0 ? '+' : ''}${fmt1(change)} % depuis ${communes.pricePrevYear}` : ''}
          </Typography>
        </div>
        <div className="tile">
          <Typography variant="caption">Vote comme la majorité des Suisses</Typography>
          <div className="big">{v ? `${v.agree} %` : '—'}</div>
          <Typography variant="caption" className="muted">{v ? `sur ${v.n} objets fédéraux depuis ${votes.from.slice(0, 4)}` : 'pas de résultats pour cette commune'}</Typography>
        </div>
        {v ? (
          <div className="tile">
            <Typography variant="caption">Votation la plus serrée</Typography>
            <div className="big">{fmt1(v.closest[1])} %</div>
            <Typography variant="caption" className="muted">de oui · {vote(v.closest[0]).t} ({dateFr(vote(v.closest[0]).d)})</Typography>
          </div>
        ) : null}
        {v ? (
          <div className="tile">
            <Typography variant="caption">Plus gros oui · plus gros non</Typography>
            <div className="big">{fmt0(v.max[1])} / {fmt0(v.min[1])} %</div>
            <Typography variant="caption" className="muted">
              Oui : {vote(v.max[0]).t} ({vote(v.max[0]).d.slice(0, 4)}). Non : {vote(v.min[0]).t} ({vote(v.min[0]).d.slice(0, 4)}).
            </Typography>
          </div>
        ) : null}
        <div className="tile">
          <Typography variant="caption">Plus fort séisme à moins de 30 km</Typography>
          <div className="big">{strongest ? `M ${fmt1(strongest[3])}` : 'aucun'}</div>
          <Typography variant="caption" className="muted">
            {strongest ? `${strongest[4] || 'lieu non nommé'}, ${dateFr(strongest[0].slice(0, 10))}. ${near30.length} séismes M ≥ 2,5 depuis 1975` : 'de magnitude 2,5 ou plus depuis 1975'}
            {latest && latest !== strongest ? `, le dernier en ${latest[0].slice(0, 4)}.` : strongest ? '.' : ''}
          </Typography>
        </div>
        <div className="tile">
          <Typography variant="caption">Cours d'eau mesuré le plus proche</Typography>
          <Shown load={riverList}>
            {(list) => {
              const n = nearest(list, c.lat, c.lon, (x) => [x.lat, x.lon])
              return n ? (
                <>
                  <div className="big">{fmt1(n.item.temp)} °C</div>
                  <Typography variant="caption" className="muted">
                    {n.item['water-body-name']} à {n.item.name}, à {fmt0(n.km)} km · maintenant
                  </Typography>
                </>
              ) : <div className="big">—</div>
            }}
          </Shown>
        </div>
        <div className="tile">
          <Typography variant="caption">Fondue ou raclette la plus proche</Typography>
          <div className="big">{racF ? `${fmt0(racF.km)} km` : '—'}</div>
          <Typography variant="caption" className="muted">
            {racF ? `${racF.item.name}${racF.item.town ? `, ${racF.item.town}` : ''}` : 'aucune adresse connue'}
            {racS && (!racF || racS.km < racF.km - 1) ? `. Cuisine suisse plus près : ${racS.item.name}, à ${fmt0(racS.km)} km` : ''} · OpenStreetMap
          </Typography>
        </div>
        <div className="tile">
          <Typography variant="caption">Espèces observées à moins de 5 km</Typography>
          <div className="big">{species === 'loading' ? '…' : species === 'error' ? '—' : species.n >= 1000 ? '1000+' : fmt0(species.n)}</div>
          <Typography variant="caption" className="muted">{typeof species === 'object' ? `${fmt0(species.obs)} observations · GBIF` : 'GBIF'}</Typography>
        </div>
      </div>
    </div>
  )
}
