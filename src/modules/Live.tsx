import { GridItem } from 'alpina-ui'
import { aareBern, bitcoinCHF, dayTime, departures, fmt0, fmt1, hhmm, sun, weatherLabel, weatherNow } from '../lib/api'
import type { Relay } from '../lib/api'
import { useLoad, type Load } from '../lib/useLoad'
import { Section, SectionHead, Shown, Tile } from '../components/bits'

const loadDeps = () => departures('Bern', 30)
const MIN = 60_000

export function Live({ relay, aare, weather }: {
  relay: Load<Relay>
  aare: Load<Awaited<ReturnType<typeof aareBern>>>
  weather: Load<Awaited<ReturnType<typeof weatherNow>>>
}) {
  const deps = useLoad(loadDeps, 2 * MIN)
  const btc = useLoad(bitcoinCHF, 5 * MIN)
  const sunT = useLoad(() => sun())

  return (
    <Section id="live" surface="ink">
      <SectionHead num="04" title="La Suisse en direct" aside="Mise à jour automatique" />
      <GridItem small={4} medium={8} large={12}>
        <div className="tiles">
          <Tile label="Aar à Berne" value={<Shown load={aare}>{(a) => (a.temperature != null ? `${fmt1(a.temperature)} °C` : '—')}</Shown>}
            note={<Shown load={aare}>{(a) => (a.flow != null ? `débit ${fmt1(a.flow)} m³/s` : '')}</Shown>} />
          <Tile label="Météo à Berne" value={<Shown load={weather}>{(w) => `${fmt1(w.temperature_2m)} °C`}</Shown>}
            note={<Shown load={weather}>{(w) => weatherLabel(w.weather_code)}</Shown>} />
          <Tile label="Départs en retard · Berne" value={<Shown load={deps}>{(d) => `${d.late} / ${d.total}`}</Shown>} note="prochains départs" />
          <Tile label="Dernier séisme" value={<Shown load={relay}>{(r) => (r.quake ? `M ${fmt1(r.quake.magnitude)}` : '—')}</Shown>}
            note={<Shown load={relay}>{(r) => (r.quake ? `${r.quake.place} · ${dayTime(r.quake.time)}` : '')}</Shown>} />
          <Tile label="Bitcoin" value={<Shown load={btc}>{(p) => fmt0(p)}</Shown>} note="CHF" />
          <Tile label="Lever du soleil · Berne" value={<Shown load={sunT}>{(s) => hhmm(s.sunrise)}</Shown>}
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
