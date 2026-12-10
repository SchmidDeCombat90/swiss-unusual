import { useMemo, useState } from 'react'
import { Button, GridItem, Typography } from 'alpina-ui'
import type { Relay } from '../lib/api'
import { loadCommunes, loadQuakes, loadSwissVotes, loadVotes } from '../lib/data'
import { buildFacts, pick, shuffle } from '../lib/facts'
import type { Load } from '../lib/useLoad'
import { useLoad } from '../lib/useLoad'
import { Section } from '../components/bits'

const TITLES = [
  'La Suisse en données inutiles. Mais vraies.',
  'Des chiffres que personne ne t\'a demandés.',
  'La Suisse, version open data et sans filtre.',
  'Tout ce que la Confédération mesure. Même ça.',
]
const all = () => Promise.all([loadCommunes(), loadVotes(), loadSwissVotes(), loadQuakes()]).catch(() => [undefined, undefined, undefined, undefined] as const)

export function Hero({ relay }: { relay: Load<Relay> }) {
  const data = useLoad(all)
  const [title] = useState(() => pick(TITLES))
  const [seed, setSeed] = useState(0)
  const facts = useMemo(() => {
    if (relay.status === 'loading' || data.status === 'loading') return null
    const [communes, votes, swissvotes, quakes] = data.status === 'ok' ? data.data : []
    return shuffle(buildFacts({ relay: relay.status === 'ok' ? relay.data : undefined, communes, votes, swissvotes, quakes })).slice(0, 3)
    // seed : nouveau tirage à la demande
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relay.status, data.status, seed])

  return (
    <Section id="top">
      <GridItem rule="section" small={4} medium={2} large={3}>
        <Typography variant="caption">Données ouvertes suisses</Typography>
      </GridItem>
      <GridItem small={4} medium={6} large={9}>
        <Typography as="h1" variant="poster">{title}</Typography>
      </GridItem>
      {(facts ?? [null, null, null]).map((f, i) => (
        <GridItem key={f?.id ?? i} rule="section" small={4} medium={i === 0 ? 8 : 4} large={4}>
          <p className="big" style={{ color: i === 0 ? 'var(--al-accent)' : undefined, minHeight: '1em' }}>{f?.big ?? ''}</p>
          <Typography>{f ? highlight(f.text, f.strong) : '…'}</Typography>
        </GridItem>
      ))}
      <GridItem small={4} medium={8} large={12}>
        <Button variant="ghost" size="sm" onClick={() => setSeed((s) => s + 1)} disabled={!facts}>Trois autres chiffres</Button>
      </GridItem>
    </Section>
  )
}

function highlight(text: string, strong?: string) {
  if (!strong || !text.includes(strong)) return text
  const [a, ...rest] = text.split(strong)
  return <>{a}<strong>{strong}</strong>{rest.join(strong)}</>
}
