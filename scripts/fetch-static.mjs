// Données « lourdes » des modules 02, 03 et 06, préparées avant chaque build par GitHub Actions.
// - communes.json        : nom, canton, centre, prix de l'électricité (ElCom via LINDAS)
// - votes-communes.json  : résumé des votations fédérales par commune depuis 1981 (OFS)
// - swissvotes.json      : toutes les votations fédérales par canton depuis 1848 (Swissvotes, CC BY 4.0)
// - quakes.json          : séismes M ≥ 2,5 en Suisse et environs depuis 1975 (SED)
// - raclette.json        : lieux fondue / raclette d'OpenStreetMap (ODbL)
// Les fichiers de votation, qui ne changent plus, sont gardés dans .cache/ entre deux builds (actions/cache).
// Si une source échoue, on reprend la dernière version de .cache/out/.
import { mkdir, readFile, writeFile, access, cp } from 'node:fs/promises'
import { feature } from 'topojson-client'
import { geoCentroid } from 'd3-geo'

const ROOT = new URL('../', import.meta.url)
const DATA = new URL('public/data/', ROOT)
const CACHE = new URL('.cache/', ROOT)
const VOTES_CACHE = new URL('.cache/votes/', ROOT)
const OUT_CACHE = new URL('.cache/out/', ROOT)
await mkdir(VOTES_CACHE, { recursive: true })
await mkdir(OUT_CACHE, { recursive: true })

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
const exists = (u) => access(u).then(() => true, () => false)
const round = (n, d = 1) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10 ** d) / 10 ** d)

/** Écrit un fichier de données et en garde une copie de secours dans le cache. */
async function output(name, data) {
  const txt = JSON.stringify(data)
  await writeFile(new URL(name, DATA), txt)
  await writeFile(new URL(name, OUT_CACHE), txt)
  console.log(`  → ${name} (${Math.round(txt.length / 1024)} Ko)`)
}
async function step(name, fn) {
  try {
    await fn()
    console.log(`✓ ${name}`)
  } catch (e) {
    console.warn(`✗ ${name} : ${e.stack ?? e}`)
    // Reprend la dernière version connue si elle existe
    for (const f of step.files[name] ?? []) {
      if (await exists(new URL(f, OUT_CACHE))) {
        await writeFile(new URL(f, DATA), await readFile(new URL(f, OUT_CACHE)))
        console.warn(`  ↺ ${f} repris du cache`)
      }
    }
    if (name === 'votes' && (await exists(new URL('vc/', OUT_CACHE)))) {
      await cp(new URL('vc/', OUT_CACHE), new URL('vc/', DATA), { recursive: true })
      console.warn('  ↺ vc/ repris du cache')
    }
  }
}
step.files = {
  communes: ['communes.json'],
  votes: ['votes-communes.json'],
  swissvotes: ['swissvotes.json'],
  quakes: ['quakes.json'],
  raclette: ['raclette.json'],
}

async function sparql(q) {
  const res = await get('https://lindas.admin.ch/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json' },
    body: 'query=' + encodeURIComponent(q),
  })
  const j = await res.json()
  return j.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])))
}

// ---------- Géométries : liste des communes actuelles et leur centre ----------
const topo = JSON.parse(await readFile(new URL('ch.topo.json', DATA), 'utf8'))
const muniFeatures = feature(topo, topo.objects.municipalities).features
const geo = new Map(muniFeatures.map((f) => {
  const [lon, lat] = geoCentroid(f)
  return [Number(f.id), { lat: round(lat, 4), lon: round(lon, 4) }]
}))
console.log(`${geo.size} communes dans la géométrie`)

/** Population résidante permanente par commune, dernière année (OFS, STATPOP via PxWeb) */
async function population() {
  const u = 'https://www.pxweb.bfs.admin.ch/api/v1/fr/px-x-0102010000_101/px-x-0102010000_101.px'
  const meta = await (await get(u)).json()
  const year = meta.variables.find((v) => v.code === 'Jahr').values.at(-1)
  const geoVar = meta.variables[1]
  const body = {
    query: [
      { code: 'Jahr', selection: { filter: 'item', values: [year] } },
      { code: geoVar.code, selection: { filter: 'all', values: ['*'] } },
      { code: 'Bevölkerungstyp', selection: { filter: 'item', values: ['1'] } },
      { code: 'Staatsangehörigkeit (Kategorie)', selection: { filter: 'item', values: ['-99999'] } },
      { code: 'Geschlecht', selection: { filter: 'item', values: ['-99999'] } },
      { code: 'Alter', selection: { filter: 'item', values: ['-99999'] } },
    ],
    response: { format: 'json' },
  }
  const txt = await (await get(u, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }, 300000)).text()
  const j = JSON.parse(txt.replace(/^\uFEFF/, ''))
  const text = new Map(geoVar.values.map((v, i) => [v, geoVar.valueTexts[i]]))
  const out = new Map()
  for (const d of j.data) {
    const t = text.get(d.key[1]) ?? ''
    if (t.startsWith('......')) out.set(Number(d.key[1]), Number(d.values[0]))
  }
  console.log(`  population ${year} : ${out.size} communes`)
  return out
}

// ---------- 02/03 : communes + électricité ----------
await step('communes', async () => {
  const names = await sparql(`PREFIX schema: <http://schema.org/>
    SELECT ?id ?name ?canton WHERE {
      ?m a <https://schema.ld.admin.ch/PoliticalMunicipality> , <https://version.link/Identity> ;
         schema:identifier ?id ; schema:name ?name ; schema:containedInPlace ?c .
      FILTER(STRSTARTS(STR(?c), "https://ld.admin.ch/canton/"))
      BIND(STRAFTER(STR(?c), "canton/") AS ?canton) }`)
  const P = 'https://energy.ld.admin.ch/elcom/electricityprice/dimension/'
  const years = await sparql(`SELECT DISTINCT ?period WHERE {
      <https://energy.ld.admin.ch/elcom/electricityprice> <https://cube.link/observationSet> ?set .
      ?set <https://cube.link/observation> ?obs . ?obs <${P}period> ?period } ORDER BY DESC(?period) LIMIT 2`)
  const [y, yPrev] = years.map((r) => r.period)
  const prices = async (year) => new Map((await sparql(`SELECT ?m (AVG(?total) AS ?price) WHERE {
      <https://energy.ld.admin.ch/elcom/electricityprice> <https://cube.link/observationSet> ?set .
      ?set <https://cube.link/observation> ?obs .
      ?obs <${P}period> "${year}"^^<http://www.w3.org/2001/XMLSchema#gYear> ;
           <${P}category> <https://energy.ld.admin.ch/elcom/electricityprice/category/H4> ;
           <${P}product> <https://energy.ld.admin.ch/elcom/electricityprice/product/standard> ;
           <${P}municipality> ?m ; <${P}total> ?total } GROUP BY ?m`))
    .map((r) => [Number(r.m.split('/').pop()), Number(r.price)]))
  const now = await prices(y)
  const before = await prices(yPrev)
  const pop = await population().catch(async (e) => {
    console.warn(`  population indisponible : ${e.message} — on reprend la dernière connue`)
    try {
      const old = JSON.parse(await readFile(new URL('communes.json', OUT_CACHE), 'utf8'))
      return new Map(old.communes.filter((c) => c.pop != null).map((c) => [c.id, c.pop]))
    } catch { return new Map() }
  })

  const byId = new Map(names.map((n) => [Number(n.id), n]))
  const list = []
  for (const [id, g] of geo) {
    const n = byId.get(id)
    if (!n) continue
    list.push({ id, name: n.name, canton: Number(n.canton), ...g, pop: pop.get(id) ?? null, price: round(now.get(id), 2), pricePrev: round(before.get(id), 2) })
  }
  const sorted = list.map((c) => c.price).filter((p) => p != null).sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  // rang : 1 = électricité la moins chère
  const rank = new Map([...list].filter((c) => c.price != null).sort((a, b) => a.price - b.price).map((c, i) => [c.id, i + 1]))
  for (const c of list) c.rank = rank.get(c.id) ?? null
  list.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  await output('communes.json', { priceYear: y, pricePrevYear: yPrev, median: round(median, 2), ranked: rank.size, communes: list })
})

// ---------- 02/03 : votations par commune depuis 1981 ----------
let ofsSummaries = []
const ofsIndex = [] // { d, ch, i } : votations OFS et numéro de leur fichier public/data/vc/<i>.json
await step('votes', async () => {
  const pkg = await (await get('https://ckan.opendata.swiss/api/3/action/package_show?id=echtzeitdaten-am-abstimmungstag-zu-eidgenoessischen-abstimmungsvorlagen')).json()
  const files = pkg.result.resources
    .map((r) => {
      const m = (r.name?.fr ?? r.name?.de ?? '').match(/(\d{2})\.(\d{2})\.(\d{4})/)
      return m ? { date: `${m[3]}-${m[2]}-${m[1]}`, url: r.url } : null
    })
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date))

  // Résumé compact par date, mis en cache (les résultats définitifs ne changent plus)
  const recent = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
  const queue = [...files]
  const summaries = []
  async function worker() {
    while (queue.length) {
      const f = queue.shift()
      const cached = new URL(`${f.date}.v2.json`, VOTES_CACHE)
      if (f.date < recent && (await exists(cached))) {
        summaries.push(JSON.parse(await readFile(cached, 'utf8')))
        continue
      }
      const j = await (await get(f.url, {}, 300000)).json()
      const vorlagen = j.schweiz.vorlagen.map((v) => {
        const title = (v.vorlagenTitel.find((t) => t.langKey === 'fr') ?? v.vorlagenTitel[0]).text
        const communes = {}
        const cantons = {}
        for (const k of v.kantone ?? []) if (k.resultat?.jaStimmenInProzent != null) cantons[k.geoLevelnummer] = round(k.resultat.jaStimmenInProzent, 1)
        for (const k of v.kantone ?? []) for (const g of k.gemeinden ?? []) {
          const p = g.resultat?.jaStimmenInProzent
          if (p != null) communes[g.geoLevelnummer] = round(p, 1)
        }
        return { title, ch: round(v.resultat?.jaStimmenInProzent, 2), cantons, communes }
      })
      const s = { date: f.date, vorlagen }
      await writeFile(cached, JSON.stringify(s))
      summaries.push(s)
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  summaries.sort((a, b) => a.date.localeCompare(b.date))
  ofsSummaries = summaries

  const votes = []
  const per = new Map() // id → stats
  await mkdir(new URL('vc/', DATA), { recursive: true })
  for (const s of summaries) for (const v of s.vorlagen) {
    if (v.ch == null) continue
    const i = votes.length
    votes.push({ d: s.date, t: v.title, ch: v.ch })
    ofsIndex.push({ d: s.date, ch: v.ch, i })
    const kept = Object.fromEntries(Object.entries(v.communes).filter(([id]) => geo.has(Number(id))))
    await writeFile(new URL(`vc/${i}.json`, DATA), JSON.stringify(kept))
    await mkdir(new URL('vc/', OUT_CACHE), { recursive: true })
    await writeFile(new URL(`vc/${i}.json`, OUT_CACHE), JSON.stringify(kept))
    for (const [idStr, p] of Object.entries(v.communes)) {
      const id = Number(idStr)
      if (!geo.has(id)) continue
      let st = per.get(id)
      if (!st) per.set(id, (st = { n: 0, agree: 0, closest: null, max: null, min: null }))
      st.n++
      if ((p > 50) === (v.ch > 50)) st.agree++
      if (!st.closest || Math.abs(p - 50) < Math.abs(st.closest[1] - 50)) st.closest = [i, p]
      if (!st.max || p > st.max[1]) st.max = [i, p]
      if (!st.min || p < st.min[1]) st.min = [i, p]
    }
  }
  const communes = {}
  for (const [id, st] of per) communes[id] = { n: st.n, agree: round((st.agree / st.n) * 100, 0), closest: st.closest, max: st.max, min: st.min }
  await output('votes-communes.json', { from: summaries[0]?.date, to: summaries.at(-1)?.date, votes, communes })
})

// ---------- 06 : Swissvotes, toutes les votations par canton depuis 1848 ----------
function parseCSV(text, sep = ';') {
  const rows = []
  let row = [], field = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++ } else q = false }
      else field += c
    } else if (c === '"') q = true
    else if (c === sep) { row.push(field); field = '' }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (c !== '\r') field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows
}
const CANTONS = ['zh', 'be', 'lu', 'ur', 'sz', 'ow', 'nw', 'gl', 'zg', 'fr', 'so', 'bs', 'bl', 'sh', 'ar', 'ai', 'sg', 'gr', 'ag', 'tg', 'ti', 'vd', 'vs', 'ne', 'ge', 'ju']
await step('swissvotes', async () => {
  const text = (await (await get('https://swissvotes.ch/page/dataset/swissvotes_dataset.csv')).text()).replace(/^﻿/, '')
  const [head, ...rows] = parseCSV(text)
  const col = (name) => {
    const i = head.indexOf(name)
    if (i < 0) throw new Error(`colonne absente : ${name}`)
    return i
  }
  const iD = col('datum'), iT = col('titel_kurz_f'), iCh = col('volkja-proz'), iA = col('annahme'), iN = col('anr')
  const iC = CANTONS.map((c) => col(`${c}-japroz`))
  const num = (s) => {
    const n = Number(String(s).replace(',', '.'))
    return s === '' || s === '.' || !Number.isFinite(n) || n < 0 || n > 100 ? null : round(n, 1)
  }
  const votes = rows
    .filter((r) => r.length >= head.length && r[iD])
    .map((r) => {
      const [dd, mm, yy] = r[iD].split('.')
      return { n: r[iN], d: `${yy}-${mm}-${dd}`, t: r[iT], ch: num(r[iCh]), ok: r[iA] === '1', c: iC.map((i) => num(r[i])) }
    })
    .filter((v) => v.ch != null && v.d <= new Date().toISOString().slice(0, 10))
  // Swissvotes remplit les résultats cantonaux avec du retard : on complète avec l'OFS (même date, même % national)
  let filled = 0
  for (const v of votes) {
    const o = ofsIndex.find((x) => x.d === v.d && Math.abs(x.ch - v.ch) < 0.2)
    if (o) v.o = o.i
    if (v.c.some((p) => p != null)) continue
    const s = ofsSummaries.find((x) => x.date === v.d)
    const match = s?.vorlagen.find((o) => o.ch != null && Math.abs(o.ch - v.ch) < 0.2)
    if (match?.cantons) {
      v.c = CANTONS.map((_, i) => match.cantons[i + 1] ?? null)
      filled++
    }
  }
  console.log(`  ${filled} votations complétées avec les résultats cantonaux de l'OFS`)
  votes.sort((a, b) => a.d.localeCompare(b.d) || a.n.localeCompare(b.n, undefined, { numeric: true }))
  await output('swissvotes.json', votes)
})

// ---------- 02 : séismes ----------
await step('quakes', async () => {
  const url = 'https://eida.ethz.ch/fdsnws/event/1/query?format=text&starttime=1975-01-01&minmagnitude=2.5&minlat=45.6&maxlat=48.0&minlon=5.8&maxlon=10.7&orderby=time-asc&limit=20000'
  const txt = await (await get(url, {}, 300000)).text()
  const list = txt.split('\n').filter((l) => l && !l.startsWith('#')).map((l) => {
    const f = l.split('|')
    const t = f[1].endsWith('Z') ? f[1] : f[1] + 'Z'
    return [t.slice(0, 16), round(Number(f[2]), 3), round(Number(f[3]), 3), round(Number(f[10]), 1), f[12]]
  })
  if (list.length < 100) throw new Error(`trop peu de séismes (${list.length})`)
  await output('quakes.json', list)
})

// ---------- 02 : fondue et raclette dans OpenStreetMap ----------
await step('raclette', async () => {
  const q = `[out:json][timeout:120];area["ISO3166-1"="CH"]["admin_level"="2"]->.a;
    (nwr["cuisine"~"fondue|raclette|swiss"](area.a);nwr["amenity"~"restaurant|bar|pub"]["name"~"[Ff]ondue|[Rr]aclette|[Cc]aquelon|[Cc]arnotzet|[Cc]hâlet|[Cc]halet"](area.a););out center tags;`
  const mirrors = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter']
  let j, last
  for (const m of mirrors) {
    try {
      j = await (await get(m, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 180000, 2)).json()
      break
    } catch (e) { last = e }
  }
  if (!j) throw last
  const seen = new Set()
  const list = []
  for (const e of j.elements) {
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon
    if (lat == null || !e.tags?.name) continue
    const key = `${e.tags.name}|${lat.toFixed(3)}|${lon.toFixed(3)}`
    if (seen.has(key)) continue
    seen.add(key)
    const fondue = /fondue|raclette/.test(e.tags.cuisine ?? '') || /fondue|raclette|caquelon|carnotzet/i.test(e.tags.name)
    list.push({ name: e.tags.name, lat: round(lat, 5), lon: round(lon, 5), town: e.tags['addr:city'] ?? null, kind: fondue ? 'fondue' : 'swiss' })
  }
  await output('raclette.json', list)
})

await writeFile(new URL('built-at.txt', CACHE), new Date().toISOString())
