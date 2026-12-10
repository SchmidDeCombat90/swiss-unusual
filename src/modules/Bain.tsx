import { useMemo, useState } from 'react'
import { GridItem, Typography } from 'alpina-ui'
import { fmt0, fmt1, weatherLabel, weatherNow } from '../lib/api'
import { km } from '../lib/data'
import { nearestWater, remember, type City, type Water } from '../lib/places'
import type { Load } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'
import { CityPicker } from '../components/CityPicker'

// Seuils assumés
const BAIN_MIN = 18 // °C d'eau pour dire oui
const FONDUE_MAX = 10 // °C d'air en dessous duquel c'est un temps à fondue

export function Bain({ city, setCity, water, weather }: {
  city: City
  setCity: (id: string) => void
  water: Load<Water[]>
  weather: Load<Awaited<ReturnType<typeof weatherNow>>>
}) {
  return (
    <Section id="bain">
      <SectionHead num="05" title="Baignade ou fondue ?" aside="Maintenant" />
      <GridItem small={4} medium={8} large={12}>
        <CityPicker city={city} setCity={setCity} id="city-bain" />
      </GridItem>
      <GridItem small={4} medium={4} large={6}>
        <Shown load={water}>{(list) => <Swim list={list} city={city} />}</Shown>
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

function Swim({ list, city }: { list: Water[]; city: City }) {
  const [chosen, setChosen] = useState<string | null>(() => remember('water'))
  const auto = useMemo(() => nearestWater(list, city.lat, city.lon, true), [list, city])
  const w = list.find((x) => x.id === chosen) ?? auto
  const lakes = list.filter((x) => x.type === 'lake')
  const rivers = list.filter((x) => x.type === 'river')
  if (!w) return <Typography>Aucune mesure disponible.</Typography>
  const yes = w.temp >= BAIN_MIN
  const pick = (id: string) => { setChosen(id || null); remember('water', id) }
  return (
    <div className={yes ? 'answer yes' : 'answer'}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-2)', alignItems: 'center' }}>
        <label htmlFor="water-pick"><Typography as="span" variant="label">Peut-on se baigner dans</Typography></label>
        <select id="water-pick" className="pick" value={chosen && list.some((x) => x.id === chosen) ? chosen : ''} onChange={(e) => pick(e.target.value)}>
          <option value="">le plus proche de {city.name} ({auto?.body})</option>
          <optgroup label="Lacs">{lakes.map((x) => <option key={x.id} value={x.id}>{x.body} · {x.station}</option>)}</optgroup>
          <optgroup label="Rivières">{rivers.map((x) => <option key={x.id} value={x.id}>{x.body} · {x.station}</option>)}</optgroup>
        </select>
      </div>
      <p className="huge">{yes ? 'OUI' : 'NON'}</p>
      <Typography>
        {w.body} à {w.station} ({fmt0(km(city.lat, city.lon, w.lat, w.lon))} km) : eau à {fmt1(w.temp)} °C. {yes ? 'Vas-y.' : w.temp >= 15 ? 'Pour les courageux.' : 'Reviens en juillet.'}
      </Typography>
    </div>
  )
}
