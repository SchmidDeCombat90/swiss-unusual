// Récupère les données que le navigateur ne peut pas lire lui-même (CORS) ou qui sont trop lourdes.
// Lancé par GitHub Actions avant chaque build (voir .github/workflows/deploy.yml).
// Chaque source est indépendante : si l'une échoue, on garde sa dernière valeur connue.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import spots from '../src/data/spots.json' with { type: 'json' }

const OUT = new URL('../public/data/relay.json', import.meta.url)
const UA = { 'User-Agent': 'swiss-unusual (github.com/SchmidDeCombat90/swiss-unusual)' }

async function get(url, opts = {}, timeoutMs = 120000, tries = 4) {
  // Nouvelles tentatives en cas de coupure réseau, 429 (trop de requêtes) ou erreur serveur 5xx
  for (let attempt = 1; ; attempt++) {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetch(url, { ...opts, headers: { ...UA, ...(opts.headers ?? {}) }, signal: ctrl.signal })
      if (res.ok) return res
      const retryable = res.status === 429 || res.status >= 500
      if (!retryable || attempt >= tries) throw new Error(`HTTP ${res.status} ${url}`)
      const wait = Number(res.headers.get('retry-after')) * 1000 || 5000 * 2 ** (attempt - 1)
      console.warn(`  … HTTP ${res.status}, nouvel essai dans ${Math.round(wait / 1000)} s`)
      await new Promise((r) => setTimeout(r, wait))
    } catch (e) {
      if (String(e.message).startsWith('HTTP ') || attempt >= tries) throw e
      console.warn(`  … ${e.message}, nouvel essai`)
      await new Promise((r) => setTimeout(r, 5000 * 2 ** (attempt - 1)))
    } finally {
      clearTimeout(t)
    }
  }
}
const json = async (url, opts) => (await get(url, opts)).json()

let previous = {}
try { previous = JSON.parse(await readFile(OUT, 'utf8')) } catch { /* premier lancement */ }

async function step(name, fn, fallback) {
  try {
    const v = await fn()
    console.log(`✓ ${name}`)
    return v
  } catch (e) {
    console.warn(`✗ ${name} : ${e.message} — on garde la valeur précédente`)
    return fallback
  }
}

// --- Zurich : noms de chiens, dernière année disponible
const ZH_RES = '8b8d1af7-5b43-418c-8eef-d03f2a2fd777'
const zurich = await step('Zurich chiens', async () => {
  const sql = `SELECT "HundenameText" AS name, SUM(CAST("AnzHunde" AS int)) AS n, MAX("StichtagDatJahr") AS y
    FROM "${ZH_RES}" WHERE "StichtagDatJahr" = (SELECT MAX("StichtagDatJahr") FROM "${ZH_RES}")
    GROUP BY "HundenameText" ORDER BY n DESC LIMIT 10`
  const j = await json(`https://data.stadt-zuerich.ch/api/3/action/datastore_search_sql?sql=${encodeURIComponent(sql)}`)
  const recs = j.result.records
  return { dogs: recs.map((r) => ({ name: r.name, count: Number(r.n) })), year: String(recs[0].y) }
}, { dogs: previous.atlas?.zurichDogs ?? [], year: previous.atlas?.zurichDogsYear ?? '' })

// --- Opendatasoft (Bâle, Saint-Gall) : nombre d'enregistrements d'un jeu
const odsCount = (base, id) => async () => (await json(`${base}/api/explore/v2.1/catalog/datasets/${id}/records?limit=0`)).total_count
const baselToilets = await step('Bâle toilettes', odsCount('https://data.bs.ch', '100031'), previous.atlas?.baselToilets ?? null)
const baselDogSigns = await step('Bâle panneaux chiens', odsCount('https://data.bs.ch', '100023'), previous.atlas?.baselDogSigns ?? null)
const stGallenBins = await step('Saint-Gall poubelles', odsCount('https://daten.stadt.sg.ch', 'hundekotbehalter'), previous.atlas?.stGallenBins ?? null)

// --- Points pour les cartes de l'atlas
const odsPoints = (base, id, extra = () => null) => async () => {
  const rows = await json(`${base}/api/explore/v2.1/catalog/datasets/${id}/exports/json`)
  return rows.filter((r) => r.geo_point_2d).map((r) => [Math.round(r.geo_point_2d.lat * 1e5) / 1e5, Math.round(r.geo_point_2d.lon * 1e5) / 1e5, extra(r)])
}
const points = {
  baselToilets: await step('Bâle toilettes (carte)', odsPoints('https://data.bs.ch', '100031', (r) => r.bezeichnung ?? null), previous.atlas?.points?.baselToilets ?? []),
  baselDogSigns: await step('Bâle panneaux (carte)', odsPoints('https://data.bs.ch', '100023', (r) => (/verbot/i.test(r.hs_beschreibung ?? '') ? 'interdit' : 'laisse')), previous.atlas?.points?.baselDogSigns ?? []),
  stGallenBins: await step('Saint-Gall poubelles (carte)', odsPoints('https://daten.stadt.sg.ch', 'hundekotbehalter', (r) => r.standort ?? null), previous.atlas?.points?.stGallenBins ?? []),
}

// --- OpenStreetMap : fondue ou raclette dans toute la Suisse (plusieurs serveurs, car ils saturent souvent)
const fondueRaclette = await step('Overpass fondue', async () => {
  const q = '[out:json][timeout:60];area["ISO3166-1"="CH"]["admin_level"="2"]->.a;(nwr["cuisine"~"fondue|raclette"](area.a););out count;'
  const mirrors = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
  let last
  for (const m of mirrors) {
    try {
      const j = await (await get(m, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 90000, 2)).json()
      return Number(j.elements[0].tags.total)
    } catch (e) { last = e }
  }
  throw last
}, previous.atlas?.fondueRaclette ?? null)

// --- Séismes : dernier événement localisé en Suisse et environs (Service sismologique suisse)
const quake = await step('Séismes SED', async () => {
  const txt = await (await get('https://eida.ethz.ch/fdsnws/event/1/query?format=text&limit=1&orderby=time&minlat=45.8&maxlat=47.9&minlon=5.9&maxlon=10.6')).text()
  const line = txt.split('\n').find((l) => l && !l.startsWith('#'))
  const f = line.split('|')
  return { time: new Date(f[1].endsWith('Z') ? f[1] : f[1] + 'Z').toISOString(), magnitude: Number(f[10]), place: f[12] }
}, previous.quake ?? null)

// --- Électricité : dernier quart d'heure disponible
const energy = await step('Energy-Charts', async () => {
  const j = await json('https://api.energy-charts.info/public_power?country=ch')
  const types = j.production_types
  const series = (name) => types.find((t) => t.name === name)?.data ?? []
  const skip = new Set(['Load', 'Residual load', 'Renewable share of load', 'Renewable share of generation', 'Cross border electricity trading'])
  const gen = types.filter((t) => !skip.has(t.name))
  const nuclear = series('Nuclear')
  let i = j.unix_seconds.length - 1
  while (i > 0 && (nuclear[i] == null || gen.some((t) => t.data[i] == null))) i--
  const total = gen.reduce((s, t) => s + Math.max(0, t.data[i] ?? 0), 0)
  const ren = series('Renewable share of generation')[i]
  return {
    time: new Date(j.unix_seconds[i] * 1000).toISOString(),
    renewableShare: ren ?? null,
    nuclearShare: total > 0 ? (Math.max(0, nuclear[i]) / total) * 100 : null,
  }
}, previous.energy ?? null)

// --- Avalanches : degré de danger maximal du bulletin en cours
const avalanche = await step('SLF', async () => {
  const j = await json('https://aws.slf.ch/api/bulletin/caaml/fr/geojson')
  const levels = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 }
  let max = null
  let validFrom = null
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk)
    if (o && typeof o === 'object') {
      if (typeof o.mainValue === 'string' && levels[o.mainValue]) max = Math.max(max ?? 0, levels[o.mainValue])
      if (!validFrom && o.validTime?.startTime) validFrom = o.validTime.startTime
      Object.values(o).forEach(walk)
    }
  }
  walk(j)
  if (max == null) throw new Error('aucun degré trouvé')
  return { maxLevel: max, validFrom }
}, previous.avalanche ?? null)

// --- Lacs : température de surface simulée par Alplakes (Eawag), de -6 h à +72 h
const stamp = (d) => d.toISOString().slice(0, 16).replace(/[-:T]/g, '')
const lakes = {}
const lakeCache = new Map()
for (const s of spots.filter((x) => x.src.startsWith('alplakes'))) {
  const id = `${s.src}|${s.model ?? ''}|${s.lake}`
  if (!lakeCache.has(id)) {
    lakeCache.set(id, await step(`Alplakes ${s.lake}`, async () => {
      for (const hours of [72, 36, 12]) {
        const start = stamp(new Date(Date.now() - 6 * 3600e3))
        const end = stamp(new Date(Date.now() + hours * 3600e3))
        const url = s.src === 'alplakes3d'
          ? `https://alplakes-api.eawag.ch/simulations/point/${s.model}/${s.lake}/${start}/${end}/0.5/${s.lat}/${s.lon}`
          : `https://alplakes-api.eawag.ch/simulations/1d/point/simstrat/${s.lake}/${start}/${end}/0`
        try {
          const j = await (await get(url, {}, 60000, 2)).json()
          const temps = (j.variables.temperature ?? j.variables.T).data
          const series = j.time.map((t, i) => [Math.round(Date.parse(t) / 1000), Math.round(temps[i] * 10) / 10]).filter((x) => Number.isFinite(x[1]))
          if (series.length) return series
        } catch (e) {
          if (hours === 12) throw e
        }
      }
      throw new Error('aucune donnée')
    }, null))
  }
  lakes[s.key] = lakeCache.get(id) ?? previous.lakes?.[s.key] ?? null
}

const out = {
  generatedAt: new Date().toISOString(),
  quake,
  energy,
  avalanche,
  lakes,
  atlas: { zurichDogs: zurich.dogs, zurichDogsYear: zurich.year, baselToilets, baselDogSigns, stGallenBins, fondueRaclette, points },
}
await mkdir(new URL('../public/data/', import.meta.url), { recursive: true })
await writeFile(OUT, JSON.stringify(out, null, 2) + '\n')
console.log('relay.json écrit')
