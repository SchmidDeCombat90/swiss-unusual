import { GridItem } from 'alpina-ui'
import { bitcoinCHF, dayTime, departures, fmt0, fmt1, hhmm, sun, weatherLabel, weatherNow } from '../lib/api'
import type { Relay } from '../lib/api'
import { nearestWater, type City, type Water } from '../lib/places'
import { km } from '../lib/data'
import { useLoad, type Load } from '../lib/useLoad'
import { Section, SectionHead, Shown, Tile } from '../components/bits'
import { CityPicker } from '../components/CityPicker'

const MIN = 60_000

export function Live({ relay, city, setCity, water, weather }: {
  relay: Load<Relay>
  city: City
  setCity: (id: string) => void
  water: Load<Water[]>
  weather: Load<Awaited<ReturnType<typeof weatherNow>>>
}) {
  const deps = useLoad(() => departures(city.station, 30), 2 * MIN, [city.id])
  const btc = useLoad(bitcoinCHF, 5 * MIN)
  const sunT = useLoad(() => sun(city.lat, city.lon), undefined, [city.id])

  return (
    <Section id="live" surface="ink">
      <SectionHead num="04" title="La Suisse en direct" aside="Mise à jour automatique" />
      <GridItem small={4} medium={8} large={12}>
        <CityPicker city={city} setCity={setCity} id="city-live" />
      </GridItem>
      <GridItem small={4} medium={8} large={12}>
        <div className="tiles">
          <Shown load={water}>
            {(list) => {
              const w = nearestWater(list, city.lat, city.lon)
              return (
                <Tile label={w ? `${w.body} à ${w.station}` : 'Cours d\'eau'} value={w ? `${fmt1(w.temp)} °C` : '—'}
                  note={w ? `${w.type === 'lake' ? 'lac mesuré le plus proche' : 'rivière mesurée la plus proche'}, à ${fmt0(km(city.lat, city.lon, w.lat, w.lon))} km` : ''} />
              )
            }}
          </Shown>
          <Tile label={`Météo à ${city.name}`} value={<Shown load={weather}>{(w) => `${fmt1(w.temperature_2m)} °C`}</Shown>}
            note={<Shown load={weather}>{(w) => weatherLabel(w.weather_code)}</Shown>} />
          <Tile label={`Départs en retard · ${city.station}`} value={<Shown load={deps}>{(d) => `${d.late} / ${d.total}`}</Shown>} note="prochains départs" />
          <Tile label="Dernier séisme en Suisse" value={<Shown load={relay}>{(r) => (r.quake ? `M ${fmt1(r.quake.magnitude)}` : '—')}</Shown>}
            note={<Shown load={relay}>{(r) => (r.quake ? `${r.quake.place} · ${dayTime(r.quake.time)}` : '')}</Shown>} />
          <Tile label="Bitcoin" value={<Shown load={btc}>{(p) => fmt0(p)}</Shown>} note="CHF" />
          <Tile label={`Lever du soleil · ${city.name}`} value={<Shown load={sunT}>{(s) => hhmm(s.sunrise)}</Shown>}
            note={<Shown load={sunT}>{(s) => `coucher ${hhmm(s.sunset)}`}</Shown>} />
          <Tile label="Électricité renouvelable" value={<Shown load={relay}>{(r) => (r.energy?.renewableShare != null ? `${fmt0(r.energy.renewableShare)} %` : '—')}</Shown>}
            note={<Shown load={relay}>{(r) => (r.energy?.nuclearShare != null ? `nucléaire ${fmt0(r.energy.nuclearShare)} % de la production` : '')}</Shown>} />
          <Tile label="Danger d'avalanche" value={<Shown load={relay}>{(r) => (r.avalanche?.maxLevel != null ? `${r.avalanche.maxLevel} / 5` : '—')}</Shown>}
            note="degré le plus élevé en Suisse · SLF" />
        </div>
      </GridItem>
    </Section>
  )
}
