import { useState } from 'react'
import { GridItem, Typography } from 'alpina-ui'
import { fmt1, weatherLabel, weatherNow, type Relay } from '../lib/api'
import { SPOTS, remember, type City, type Spot, type Water } from '../lib/places'
import type { Load } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'
import { CityPicker } from '../components/CityPicker'

// Seuils assumés
const BAIN_MIN = 18 // °C d'eau pour dire oui
const FONDUE_MAX = 10 // °C d'air en dessous duquel c'est un temps à fondue

export function Bain({ city, setCity, water, weather, relay }: {
  city: City
  setCity: (id: string) => void
  water: Load<Water[]>
  weather: Load<Awaited<ReturnType<typeof weatherNow>>>
  relay: Load<Relay>
}) {
  return (
    <Section id="bain">
      <SectionHead num="05" title="Baignade ou fondue ?" aside="Maintenant" />
      <GridItem small={4} medium={8} large={12}>
        <CityPicker city={city} setCity={setCity} id="city-bain" />
      </GridItem>
      <GridItem small={4} medium={4} large={6}>
        <Swim city={city} water={water} relay={relay} />
      </GridItem>
      <GridItem small={4} medium={4} large={6}>
        <Shown load={weather}>
          {(w) => {
            const wet = w.precipitation > 0 || (w.weather_code >= 51 && w.weather_code <= 86)
            const yes = w.temperature_2m < FONDUE_MAX || wet
            return (
              <div className={yes ? 'answer yes' : 'answer'}>
                <Typography as="h3" variant="label" tone={yes ? 'paper' : undefined}>Est-ce un temps à fondue à {city.name} ?</Typography>
                <p className="huge">{yes ? 'OUI' : 'NON'}</p>
                <Typography tone={yes ? 'paper' : undefined}>
                  {fmt1(w.temperature_2m)} °C, {weatherLabel(w.weather_code)}. {yes ? 'Sors le caquelon.' : 'Trop beau pour une fondue.'}
                </Typography>
              </div>
            )
          }}
        </Shown>
      </GridItem>
    </Section>
  )
}

/** Température du plan d'eau : mesure OFEV en direct pour les rivières, modèle Alplakes au plus près de maintenant pour les lacs. */
function temperature(spot: Spot, water: Load<Water[]>, relay: Load<Relay>): { t: number | null; how: string } | 'loading' {
  if (spot.src === 'ofev') {
    if (water.status === 'loading') return 'loading'
    const w = water.status === 'ok' ? water.data.find((x) => x.id === spot.station) : undefined
    return { t: w?.temp ?? null, how: 'mesure OFEV en direct' }
  }
  if (relay.status === 'loading') return 'loading'
  const series = relay.status === 'ok' ? relay.data.lakes?.[spot.key] : null
  if (!series?.length) return { t: null, how: 'modèle Alplakes' }
  const now = Date.now() / 1000
  const best = series.reduce((a, b) => (Math.abs(b[0] - now) < Math.abs(a[0] - now) ? b : a))
  // au-delà de la fin de la prévision, on n'affiche rien plutôt qu'une valeur périmée
  return Math.abs(best[0] - now) > 6 * 3600 ? { t: null, how: 'modèle Alplakes' } : { t: best[1], how: 'surface, modèle Alplakes (Eawag)' }
}

function Swim({ city, water, relay }: { city: City; water: Load<Water[]>; relay: Load<Relay> }) {
  const [chosen, setChosen] = useState<string | null>(() => remember('spot'))
  const spot = SPOTS.find((s) => s.key === chosen) ?? SPOTS.find((s) => s.canton === city.canton) ?? SPOTS[1]
  const pick = (key: string) => { setChosen(key || null); remember('spot', key) }
  const r = temperature(spot, water, relay)
  const t = r === 'loading' ? null : r.t
  const yes = t != null && t >= BAIN_MIN

  return (
    <div className={yes ? 'answer yes' : 'answer'}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-2)', alignItems: 'center' }}>
        <label htmlFor="water-pick"><Typography as="span" variant="label">Peut-on se baigner dans</Typography></label>
        <select id="water-pick" className="pick" value={chosen && SPOTS.some((s) => s.key === chosen) ? chosen : ''} onChange={(e) => pick(e.target.value)}>
          <option value="">le plan d'eau du canton de {city.name}</option>
          {SPOTS.map((s) => <option key={s.key} value={s.key}>{s.canton} · {s.name} ({s.place})</option>)}
        </select>
      </div>
      <p className="huge">{r === 'loading' ? '…' : t == null ? '?' : yes ? 'OUI' : 'NON'}</p>
      <Typography>
        <strong>{spot.name}</strong>, {spot.place} :{' '}
        {r === 'loading' ? 'chargement…' : t == null ? 'pas de température disponible pour le moment.' : (
          <>eau à {fmt1(t)} °C ({r.how}). {yes ? 'Vas-y.' : t >= 15 ? 'Pour les courageux.' : 'Reviens en juillet.'}</>
        )}
      </Typography>
    </div>
  )
}
