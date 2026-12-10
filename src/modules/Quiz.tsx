import { useMemo, useState } from 'react'
import { Button, GridItem, Typography } from 'alpina-ui'
import { fmt0, fmt1 } from '../lib/api'
import {
  CANTON_NAME, km, loadCommunes, loadQuakes, loadTopo, loadVotes,
  type ChTopo, type Commune, type CommunesFile, type Quake, type VotesFile,
} from '../lib/data'
import { useLoad } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'
import { SwissMap, type MapMark } from '../components/SwissMap'

const ROUNDS = 5
const MAX = 5000
const CANTON_PENALTY = 1500
const all = () => Promise.all([loadCommunes(), loadVotes(), loadQuakes(), loadTopo()])

export function Quiz() {
  const data = useLoad(all)
  return (
    <Section id="quiz">
      <SectionHead num="03" title="Place la commune sur la carte" aside={`${ROUNDS} manches · un clic, un point`} />
      <GridItem small={4} medium={8} large={12}>
        <Shown load={data}>{([c, v, q, t]) => <Game communes={c} votes={v} quakes={q} topo={t} />}</Shown>
      </GridItem>
    </Section>
  )
}

function pickRound(pool: Commune[], used: Set<number>): Commune {
  for (;;) {
    const c = pool[Math.floor(Math.random() * pool.length)]
    if (!used.has(c.id)) return c
  }
}

/** Score dégressif : 5000 points à 0 km, environ la moitié à 30 km. */
const score = (d: number) => Math.round(MAX * Math.exp(-d / 43))

type Level = 'villes' | 'bourgs' | 'expert'
const LEVELS: { id: Level; label: string; min: number; hint: string }[] = [
  { id: 'villes', label: 'Villes', min: 10000, hint: '10 000 habitants et plus' },
  { id: 'bourgs', label: 'Bourgs', min: 2000, hint: '2000 habitants et plus' },
  { id: 'expert', label: 'Expert', min: 0, hint: 'toutes les communes' },
]

function Game({ communes, votes, quakes, topo }: { communes: CommunesFile; votes: VotesFile; quakes: Quake[]; topo: ChTopo }) {
  const [level, setLevel] = useState<Level>('villes')
  const hasPop = communes.communes.some((c) => c.pop != null)
  // Communes avec prix et résultats de votation, pour que les indices aient du sens
  const pool = useMemo(() => {
    const min = hasPop ? LEVELS.find((l) => l.id === level)!.min : 0
    return communes.communes.filter((c) => c.price != null && votes.communes[c.id] && (c.pop ?? 0) >= min)
  }, [communes, votes, level, hasPop])
  return <Rounds key={level} pool={pool} level={level} setLevel={hasPop ? setLevel : undefined} communes={communes} votes={votes} quakes={quakes} topo={topo} />
}

function Rounds({ pool, level, setLevel, communes, votes, quakes, topo }: {
  pool: Commune[]; level: Level; setLevel?: (l: Level) => void
  communes: CommunesFile; votes: VotesFile; quakes: Quake[]; topo: ChTopo
}) {
  const [round, setRound] = useState(1)
  const [used] = useState(() => new Set<number>())
  const [target, setTarget] = useState(() => pickRound(pool, used))
  const [guess, setGuess] = useState<MapMark | null>(null)
  const [cantonShown, setCantonShown] = useState(false)
  const [result, setResult] = useState<{ d: number; pts: number } | null>(null)
  const [total, setTotal] = useState(0)
  const [history, setHistory] = useState<{ name: string; d: number; pts: number }[]>([])
  const finished = round > ROUNDS

  const v = votes.communes[target.id]
  const yesVote = votes.votes[v.max[0]]
  const near = quakes.filter((q) => km(target.lat, target.lon, q[1], q[2]) <= 30).length

  function validate() {
    if (!guess) return
    const d = km(guess.lat, guess.lon, target.lat, target.lon)
    const pts = Math.max(0, score(d) - (cantonShown ? CANTON_PENALTY : 0))
    setResult({ d, pts })
    setTotal((t) => t + pts)
    setHistory((h) => [...h, { name: target.name, d, pts }])
  }
  function next() {
    used.add(target.id)
    setRound((r) => r + 1)
    setTarget(pickRound(pool, used))
    setGuess(null)
    setCantonShown(false)
    setResult(null)
  }
  function restart() {
    used.clear()
    setRound(1)
    setTotal(0)
    setHistory([])
    setTarget(pickRound(pool, used))
    setGuess(null)
    setCantonShown(false)
    setResult(null)
  }

  if (finished) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--al-space-6)', maxWidth: '40rem' }}>
        <Typography variant="caption">Score final</Typography>
        <p className="huge" style={{ color: 'var(--al-accent)' }}>{fmt0(total)}</p>
        <Typography variant="lead">sur {fmt0(ROUNDS * MAX)} points possibles.</Typography>
        <Typography variant="caption">Niveau {LEVELS.find((l) => l.id === level)!.label.toLowerCase()}</Typography>
        <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: 'var(--al-space-2)' }}>
          {history.map((h) => <li key={h.name}>{h.name} : à {fmt0(h.d)} km, {fmt0(h.pts)} pts</li>)}
        </ol>
        <div style={{ display: 'flex', gap: 'var(--al-space-3)', flexWrap: 'wrap' }}>
          <Button onClick={restart}>Rejouer</Button>
          {setLevel && level !== 'expert' ? <Button variant="outline" onClick={() => setLevel(level === 'villes' ? 'bourgs' : 'expert')}>Niveau suivant</Button> : null}
        </div>
      </div>
    )
  }

  const clues = [
    { label: 'Électricité', text: `${fmt1(target.price!)} ct/kWh en ${communes.priceYear}, ${target.rank === 1 ? 'la moins chère de Suisse' : `${fmt0(target.rank!)}e commune la moins chère sur ${fmt0(communes.ranked)}`}.` },
    { label: 'Votations', text: `Vote comme la majorité des Suisses ${v.agree} % du temps. Son plus gros oui : ${fmt0(v.max[1])} % pour « ${yesVote.t} ».` },
    { label: 'Séismes', text: near ? `${near} séisme${near > 1 ? 's' : ''} de magnitude 2,5 ou plus à moins de 30 km depuis 1975.` : 'Aucun séisme de magnitude 2,5 ou plus à moins de 30 km depuis 1975.' },
    { label: 'Nom', text: `${target.name.length} caractères, commence par « ${target.name[0]} ».` },
  ]

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-8)' }}>
      <div style={{ flex: '1 1 20rem', display: 'flex', flexDirection: 'column', gap: 'var(--al-space-4)' }}>
        {setLevel ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-3)', alignItems: 'center' }}>
            <div className="seg" role="group" aria-label="Difficulté">
              {LEVELS.map((l) => (
                <button key={l.id} type="button" aria-pressed={l.id === level} onClick={() => setLevel(l.id)} title={l.hint}>{l.label}</button>
              ))}
            </div>
            <Typography variant="caption" className="muted">{LEVELS.find((l) => l.id === level)!.hint} · {fmt0(pool.length)} communes</Typography>
          </div>
        ) : null}
        <Typography variant="caption">Manche {round} / {ROUNDS} · <strong style={{ color: 'var(--al-accent)' }}>{fmt0(total)} pts</strong></Typography>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {clues.map((c) => (
            <li key={c.label} style={{ padding: 'var(--al-space-3) 0', borderBottom: '1px solid var(--al-line)' }}>
              <Typography variant="caption" style={{ display: 'block' }}>{c.label}</Typography>
              <Typography>{c.text}</Typography>
            </li>
          ))}
          <li style={{ padding: 'var(--al-space-3) 0', borderBottom: '2px solid var(--al-ink)' }}>
            <Typography variant="caption" style={{ display: 'block' }}>Canton · −{fmt0(CANTON_PENALTY)} pts</Typography>
            {cantonShown || result ? (
              <Typography>{CANTON_NAME[target.canton - 1]}</Typography>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setCantonShown(true)}>Révéler le canton</Button>
            )}
          </li>
        </ol>
        {result ? (
          <div className="panel" aria-live="polite">
            <Typography variant="caption">Réponse</Typography>
            <Typography variant="heading">{target.name}</Typography>
            <Typography>Tu étais à {fmt0(result.d)} km : <strong>{fmt0(result.pts)} pts</strong>.</Typography>
            <div><Button onClick={next}>{round === ROUNDS ? 'Voir le score' : 'Manche suivante'}</Button></div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--al-space-2)' }}>
            <div><Button onClick={validate} disabled={!guess}>Valider</Button></div>
            <Typography variant="caption" className="muted">
              {guess ? 'Tu peux encore déplacer ton point avant de valider.' : 'Clique sur la carte là où tu penses que se trouve la commune. Au clavier : sélectionne la carte, puis déplace le point avec les flèches (Maj pour aller plus vite).'}
            </Typography>
          </div>
        )}
      </div>
      <div className="map-card" style={{ flex: '2 1 32rem', minWidth: 0 }}>
        <SwissMap
          topo={topo}
          layer="cantons"
          fill={() => '#e9e9e6'}
          highlight={result || cantonShown ? [target.canton] : []}
          title="Carte de la Suisse : place ton repère sur la commune à deviner"
          onPick={result ? undefined : (lat, lon) => setGuess({ lat, lon, kind: 'guess' })}
          marks={[...(guess ? [guess] : []), ...(result ? [{ lat: target.lat, lon: target.lon, kind: 'answer' as const }] : [])]}
          line={result && guess ? [guess, { lat: target.lat, lon: target.lon, kind: 'answer' }] : undefined}
        />
      </div>
    </div>
  )
}
