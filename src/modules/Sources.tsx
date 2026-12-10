import { GridItem, Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow, Typography } from 'alpina-ui'
import type { Relay } from '../lib/api'
import type { Load } from '../lib/useLoad'
import { Section, SectionHead, Shown } from '../components/bits'

const rows: [string, string, string][] = [
  ['transport.opendata.ch', 'Départs et retards', 'Direct'],
  ['api.existenz.ch (OFEV)', 'Température des rivières', 'Direct'],
  ['Alplakes (Eawag)', 'Température de surface des lacs (modèle)', 'Chaque nuit, prévisions sur 3 jours'],
  ['open-meteo.com (MétéoSuisse ICON-CH1)', 'Météo', 'Direct'],
  ['coinpaprika.com', 'Bitcoin en CHF', 'Direct'],
  ['sunrise-sunset.org', 'Lever et coucher du soleil', 'Direct'],
  ['data.stadt-zuerich.ch', 'Noms de chiens', 'Chaque nuit'],
  ['data.bs.ch', 'Toilettes et zones pour chiens (avec carte)', 'Chaque nuit'],
  ['daten.stadt.sg.ch', 'Distributeurs de sacs à crottes', 'Chaque nuit'],
  ['OpenStreetMap (Overpass)', 'Fondue et raclette', 'Chaque nuit'],
  ['Service sismologique suisse (ETH)', 'Séismes', 'Chaque nuit'],
  ['energy-charts.info', 'Production d\'électricité', 'Chaque nuit'],
  ['SLF', 'Bulletin d\'avalanches', 'Chaque nuit'],
  ['LINDAS · ElCom', 'Prix de l\'électricité par commune', 'Chaque nuit'],
  ['OFS · résultats des votations', 'Votations par commune depuis 1981', 'Chaque nuit'],
  ['Swissvotes (CC BY 4.0)', 'Votations par canton depuis 1848', 'Chaque nuit'],
  ['api.gbif.org', 'Espèces observées', 'Direct'],
  ['OFS · STATPOP', 'Population des communes', 'Chaque nuit'],
  ['swiss-maps (Interactive Things, BSD)', 'Contours des communes et cantons 2026', 'Fixe'],
]

export function Sources({ relay }: { relay: Load<Relay> }) {
  return (
    <Section id="sources">
      <SectionHead num="—" title="Sources" />
      <GridItem small={4} medium={8} large={8}>
        <div style={{ overflowX: 'auto' }}>
          <Table>
            <TableCaption>
              « Direct » : ta page interroge la source en direct. « Chaque nuit » : les données sont récupérées par une tâche automatique, puis publiées avec le site.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Source</TableHead>
                <TableHead scope="col">Sert à</TableHead>
                <TableHead scope="col">Rafraîchie</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(([s, u, a]) => (
                <TableRow key={s}>
                  <TableCell>{s}</TableCell>
                  <TableCell>{u}</TableCell>
                  <TableCell>{a}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Typography variant="caption" className="muted" style={{ marginTop: 'var(--al-space-4)', display: 'block' }}>
          Dernière récupération nocturne : <Shown load={relay}>{(r) => new Date(r.generatedAt).toLocaleString('fr-CH', { timeZone: 'Europe/Zurich' })}</Shown>.
          {' '}Données : OFEV, MétéoSuisse, villes de Zurich, Bâle et Saint-Gall, © contributeurs OpenStreetMap (ODbL), SED/ETH Zurich, SLF, Fraunhofer ISE, ElCom, OFS, Swissvotes, GBIF, swisstopo.
        </Typography>
      </GridItem>
    </Section>
  )
}
