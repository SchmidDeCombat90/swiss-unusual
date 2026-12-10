import { Grid, GridItem } from 'alpina-ui'
import { aareBern, relay as loadRelay, weatherNow } from './lib/api'
import { useLoad } from './lib/useLoad'
import { Hero } from './modules/Hero'
import { Atlas } from './modules/Atlas'
import { Live } from './modules/Live'
import { Bain } from './modules/Bain'
import { Soon } from './modules/Soon'
import { Sources } from './modules/Sources'

const MIN = 60_000

export default function App() {
  const relay = useLoad(loadRelay)
  const aare = useLoad(aareBern, 10 * MIN)
  const weather = useLoad(() => weatherNow(), 10 * MIN)

  return (
    <>
      <Grid as="header" width="site" space="compact" className="site-header" align="center">
        <GridItem small={4} medium={3} large={4}>
          <a href="#top" style={{ display: 'flex', alignItems: 'center', gap: 'var(--al-space-3)', textDecoration: 'none', color: 'inherit', fontWeight: 650, fontSize: '1.25rem' }}>
            <span aria-hidden="true" style={{ width: 28, height: 28, background: 'var(--al-accent)', display: 'inline-block' }} />
            Suisse insolite
          </a>
        </GridItem>
        <GridItem small={4} medium={5} large={8}>
          <nav aria-label="Modules" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-5)', justifyContent: 'flex-end' }}>
            <a href="#atlas">Atlas</a>
            <a href="#commune">Ma commune</a>
            <a href="#quiz">Quiz</a>
            <a href="#live">En direct</a>
            <a href="#bain">Baignade &amp; fondue</a>
            <a href="#votes">Votations</a>
          </nav>
        </GridItem>
      </Grid>
      <main>
        <Hero relay={relay} />
        <Atlas relay={relay} />
        <Soon id="commune" num="02" title="Ta commune en 30 secondes" surface="ink"
          text="Tape ta commune et découvre son prix de l'électricité, le dernier séisme ressenti, le lac le plus proche, sa votation la plus serrée et la raclette la plus proche." />
        <Soon id="quiz" num="03" title="Devine la commune"
          text="Des indices tirés des données, une carte, un clic. Plus tu es proche, plus tu marques de points." />
        <Live relay={relay} aare={aare} weather={weather} />
        <Bain aare={aare} weather={weather} />
        <Soon id="votes" num="06" title="Le Röstigraben, votation par votation"
          text="Toutes les votations fédérales depuis 1848 sur une carte qui défile dans le temps." />
        <Sources relay={relay} />
      </main>
    </>
  )
}
