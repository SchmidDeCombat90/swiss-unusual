import { GridItem, Typography } from 'alpina-ui'
import type { Relay } from '../lib/api'
import type { Load } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'

export function Atlas({ relay }: { relay: Load<Relay> }) {
  return (
    <Section id="atlas">
      <SectionHead num="01" title="Atlas de la Suisse absurde" aside="Une carte, un chiffre" />
      <GridItem small={4} medium={8} large={12}>
        <Shown load={relay}>
          {(r) => {
            const top = r.atlas.zurichDogs.slice(0, 6)
            const max = top[0]?.count ?? 1
            return (
              <div className="cards">
                <article className="panel">
                  <Typography as="h3" variant="caption">Noms de chiens · Zurich {r.atlas.zurichDogsYear}</Typography>
                  <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--al-space-2)' }}>
                    {top.map((d, i) => (
                      <li key={d.name} className="bar-row">
                        <span>{d.name}</span>
                        <span className={i === 0 ? 'bar first' : 'bar'} style={{ width: `${(d.count / max) * 100}%` }} aria-hidden="true" />
                        <span className="n">{d.count}</span>
                      </li>
                    ))}
                  </ol>
                </article>
                <article className="panel">
                  <Typography as="h3" variant="caption">Toilettes publiques · Bâle</Typography>
                  <p className="big">{r.atlas.baselToilets ?? '—'}</p>
                  <Typography>installations sanitaires recensées par le canton de Bâle-Ville.</Typography>
                </article>
                <article className="panel">
                  <Typography as="h3" variant="caption">Lieux-dits improbables</Typography>
                  <p className="big" style={{ fontSize: '2.25rem' }}>Enfer</p>
                  <Typography>à Confignon (GE). La liste complète des Enfer, Misère et Paradis de Suisse arrive bientôt.</Typography>
                </article>
                <article className="panel ink">
                  <Typography as="h3" variant="caption" tone="paper">Interdit aux chiens · Bâle</Typography>
                  <p className="big">{r.atlas.baselDogSigns ?? '—'}</p>
                  <Typography tone="paper">endroits avec laisse obligatoire ou chiens interdits.</Typography>
                </article>
              </div>
            )
          }}
        </Shown>
      </GridItem>
    </Section>
  )
}
