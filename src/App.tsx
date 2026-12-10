import { useEffect, useState } from 'react'
import { Grid, GridItem } from 'alpina-ui'
import { relay as loadRelay, weatherNow } from './lib/api'
import { CITIES, cityById, remember, waters } from './lib/places'
import { useLoad } from './lib/useLoad'
import { Hero } from './modules/Hero'
import { Atlas } from './modules/Atlas'
import { Live } from './modules/Live'
import { Bain } from './modules/Bain'
import { Commune } from './modules/Commune'
import { Quiz } from './modules/Quiz'
import { Votes } from './modules/Votes'
import { Sources } from './modules/Sources'
import { ThemeToggle } from './components/ThemeToggle'

const MIN = 60_000

export default function App() {
  const relay = useLoad(loadRelay)
  // Ville mémorisée si l'utilisateur en a choisi une, sinon une ville au hasard à chaque visite
  const [cityId, setCityId] = useState(() => remember('city') ?? CITIES[Math.floor(Math.random() * CITIES.length)].id)
  const city = cityById(cityId)
  const setCity = (id: string) => { setCityId(id); remember('city', id) }
  const water = useLoad(waters, 10 * MIN)
  const weather = useLoad(() => weatherNow(city.lat, city.lon), 10 * MIN, [city.id])

  // Lien partagé vers une fiche commune : on fait défiler jusqu'à la section
  useEffect(() => {
    if (new URLSearchParams(location.search).get('commune')) {
      setTimeout(() => document.getElementById('commune')?.scrollIntoView(), 400)
    }
  }, [])

  return (
    <>
      <Grid as="header" width="site" space="compact" className="site-header" align="center">
        <GridItem small={4} medium={3} large={3}>
          <a href="#top" style={{ display: 'flex', alignItems: 'center', gap: 'var(--al-space-3)', textDecoration: 'none', color: 'inherit', fontWeight: 650, fontSize: '1.25rem' }}>
            <span aria-hidden="true" style={{ width: 28, height: 28, background: 'var(--al-accent)', display: 'inline-block' }} />
            Suisse insolite
          </a>
        </GridItem>
        <GridItem small={4} medium={5} large={9}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-5)', justifyContent: 'flex-end', alignItems: 'center' }}>
            <nav aria-label="Modules" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-5)' }}>
              <a href="#atlas">Atlas</a>
              <a href="#commune">Ma commune</a>
              <a href="#quiz">Place la commune</a>
              <a href="#live">En direct</a>
              <a href="#bain">Baignade &amp; fondue</a>
              <a href="#votes">Votations</a>
            </nav>
            <ThemeToggle />
          </div>
        </GridItem>
      </Grid>
      <main>
        <Hero relay={relay} />
        <Atlas relay={relay} />
        <Commune />
        <Quiz />
        <Live relay={relay} city={city} setCity={setCity} water={water} weather={weather} />
        <Bain city={city} setCity={setCity} water={water} weather={weather} relay={relay} />
        <Votes />
        <Sources relay={relay} />
      </main>
    </>
  )
}
