import { useState, type ReactNode } from 'react'
import { GridItem, Typography } from 'alpina-ui'
import { shuffle } from '../lib/facts'
import type { Relay } from '../lib/api'
import { loadTopo } from '../lib/data'
import type { Load } from '../lib/useLoad'
import { useLoad } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'
import { PointsMap } from '../components/PointsMap'

const BASEL = [2701, 2702, 2703] // Bâle, Bettingen, Riehen
const ST_GALLEN = [3203]
const RED = '#eb0000'
const INK = '#000'
const BLUE = '#1f5fbf'

export function Atlas({ relay }: { relay: Load<Relay> }) {
  const topo = useLoad(loadTopo)
  // Ordre des cartes différent à chaque visite
  const [order] = useState(() => shuffle([0, 1, 2, 3, 4]))
  return (
    <Section id="atlas">
      <SectionHead num="01" title="Atlas de la Suisse absurde" aside="Une carte, un chiffre" />
      <GridItem small={4} medium={8} large={12}>
        <Shown load={relay}>
          {(r) => {
            const top = r.atlas.zurichDogs.slice(0, 8)
            const max = top[0]?.count ?? 1
            const pts = r.atlas.points
            const t = topo.status === 'ok' ? topo.data : null
            const signsBan = pts?.baselDogSigns.filter((p) => p[2] === 'interdit').length ?? 0
            const cards: ReactNode[] = [
                <article key="dogs" className="panel">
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
                </article>,

                <article key="wc" className="panel">
                  <Typography as="h3" variant="caption">Toilettes publiques · Bâle-Ville</Typography>
                  <p className="big">{r.atlas.baselToilets ?? '—'}</p>
                  {t && pts?.baselToilets.length ? (
                    <div className="map-card">
                      <PointsMap topo={t} communes={BASEL} title={`${pts.baselToilets.length} toilettes publiques à Bâle, Riehen et Bettingen`}
                        points={pts.baselToilets.map(([lat, lon, label]) => ({ lat, lon, color: RED, label }))} />
                    </div>
                  ) : null}
                  <Typography variant="caption" className="muted">Survole un point pour l'adresse.</Typography>
                </article>,

                <article key="ban" className="panel">
                  <Typography as="h3" variant="caption">Chiens pas bienvenus · Bâle-Ville</Typography>
                  <p className="big">{r.atlas.baselDogSigns ?? '—'}</p>
                  {t && pts?.baselDogSigns.length ? (
                    <div className="map-card">
                      <PointsMap topo={t} communes={BASEL} title={`${signsBan} zones interdites aux chiens et ${pts.baselDogSigns.length - signsBan} zones avec laisse obligatoire à Bâle-Ville`}
                        points={pts.baselDogSigns.map(([lat, lon, k]) => ({ lat, lon, color: k === 'interdit' ? RED : BLUE, label: k === 'interdit' ? 'Chiens interdits' : 'Laisse obligatoire' }))} />
                      <div className="map-legend">
                        <span><i style={{ background: RED, borderRadius: '50%' }} />interdits ({signsBan})</span>
                        <span><i style={{ background: BLUE, borderRadius: '50%' }} />en laisse ({(pts.baselDogSigns.length - signsBan)})</span>
                      </div>
                    </div>
                  ) : null}
                </article>,

                <article key="sg" className="panel">
                  <Typography as="h3" variant="caption">Distributeurs de sacs à crottes · Saint-Gall</Typography>
                  <p className="big">{r.atlas.stGallenBins ?? '—'}</p>
                  {t && pts?.stGallenBins.length ? (
                    <div className="map-card">
                      <PointsMap topo={t} communes={ST_GALLEN} title={`${pts.stGallenBins.length} distributeurs de sacs pour chiens en ville de Saint-Gall`}
                        points={pts.stGallenBins.map(([lat, lon, label]) => ({ lat, lon, color: INK, label }))} />
                    </div>
                  ) : null}
                </article>,

                <article key="enfer" className="panel">
                  <Typography as="h3" variant="caption">Lieux-dits improbables</Typography>
                  <p className="big" style={{ fontSize: '2.25rem' }}>Enfer</p>
                  <Typography>à Confignon (GE). La liste complète des Enfer, Misère et Paradis de Suisse arrive bientôt.</Typography>
                </article>,
              ]
              return <div className="cards">{order.map((i) => cards[i])}</div>
          }}
        </Shown>
      </GridItem>
    </Section>
  )
}
