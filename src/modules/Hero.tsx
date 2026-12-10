import { GridItem, Typography } from 'alpina-ui'
import type { Relay } from '../lib/api'
import { fmt0 } from '../lib/api'
import type { Load } from '../lib/useLoad'
import { Section, Shown } from '../components/bits'

export function Hero({ relay }: { relay: Load<Relay> }) {
  return (
    <Section id="top">
      <GridItem rule="section" small={4} medium={2} large={3}>
        <Typography variant="caption">Données ouvertes suisses</Typography>
      </GridItem>
      <GridItem small={4} medium={6} large={9}>
        <Typography as="h1" variant="poster">La Suisse en données inutiles. Mais vraies.</Typography>
      </GridItem>
      <Shown load={relay}>
        {(r) => (
          <>
            <GridItem rule="section" small={4} medium={8} large={4}>
              <p className="big" style={{ color: 'var(--al-accent)' }}>{r.atlas.zurichDogs[0] ? fmt0(r.atlas.zurichDogs[0].count) : '—'}</p>
              <Typography>
                chiens s'appellent <strong>{r.atlas.zurichDogs[0]?.name ?? '…'}</strong> à Zurich. C'est le nom n° 1 de la ville.
              </Typography>
            </GridItem>
            <GridItem rule="section" small={4} medium={4} large={4}>
              <p className="big">{r.atlas.stGallenBins ?? '—'}</p>
              <Typography>distributeurs de sacs à crottes recensés par la ville de Saint-Gall.</Typography>
            </GridItem>
            <GridItem rule="section" small={4} medium={4} large={4}>
              <p className="big">{r.atlas.fondueRaclette ?? '—'}</p>
              <Typography>lieux signalés « fondue » ou « raclette » dans OpenStreetMap, pour toute la Suisse. Il en manque.</Typography>
            </GridItem>
          </>
        )}
      </Shown>
    </Section>
  )
}
