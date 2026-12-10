import { GridItem, Typography } from 'alpina-ui'
import { aareBern, fmt1, weatherLabel, weatherNow } from '../lib/api'
import type { Load } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'

// Seuils assumés, à ajuster
const BAIN_MIN = 18 // °C d'eau pour dire oui
const FONDUE_MAX = 10 // °C d'air en dessous duquel c'est un temps à fondue

export function Bain({ aare, weather }: {
  aare: Load<Awaited<ReturnType<typeof aareBern>>>
  weather: Load<Awaited<ReturnType<typeof weatherNow>>>
}) {
  return (
    <Section id="bain">
      <SectionHead num="05" title="Baignade ou fondue ?" aside="Berne, maintenant" />
      <GridItem small={4} medium={4} large={6}>
        <Shown load={aare}>
          {(a) => {
            const yes = a.temperature != null && a.temperature >= BAIN_MIN
            return (
              <div className={yes ? 'answer yes' : 'answer'}>
                <Typography as="h3" variant="label">Peut-on se baigner dans l'Aar ?</Typography>
                <p className="huge">{yes ? 'OUI' : 'NON'}</p>
                <Typography>
                  {a.temperature != null ? `Eau à ${fmt1(a.temperature)} °C.` : 'Température indisponible.'} {yes ? 'Vas-y.' : 'Reviens en juillet.'}
                </Typography>
              </div>
            )
          }}
        </Shown>
      </GridItem>
      <GridItem small={4} medium={4} large={6}>
        <Shown load={weather}>
          {(w) => {
            const wet = w.precipitation > 0 || (w.weather_code >= 51 && w.weather_code <= 86)
            const yes = w.temperature_2m < FONDUE_MAX || wet
            return (
              <div className={yes ? 'answer yes' : 'answer'}>
                <Typography as="h3" variant="label" tone={yes ? 'paper' : 'ink'}>Est-ce un temps à fondue ?</Typography>
                <p className="huge">{yes ? 'OUI' : 'NON'}</p>
                <Typography tone={yes ? 'paper' : 'ink'}>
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
