// Appels directs depuis le navigateur : uniquement des API qui l'autorisent (CORS vérifié le 10.12.2026).

export async function getJSON<T>(url: string, timeoutMs = 15000): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

export const BERN = { lat: 46.948, lon: 7.4474, name: 'Berne' }

/** Aar à Berne, Schönau (station OFEV 2135) */
export async function aareBern() {
  const j = await getJSON<{ payload: { par: string; val: number; timestamp: number }[] }>(
    'https://api.existenz.ch/apiv1/hydro/latest?locations=2135&parameters=temperature,flow',
  )
  const get = (p: string) => j.payload.find((x) => x.par === p)
  return {
    temperature: get('temperature')?.val ?? null,
    flow: get('flow')?.val ?? null,
    time: get('temperature')?.timestamp ?? null,
  }
}

/** Météo actuelle, modèle MétéoSuisse ICON-CH1 via Open-Meteo */
export async function weatherNow(lat = BERN.lat, lon = BERN.lon) {
  const j = await getJSON<{ current: { temperature_2m: number; weather_code: number; precipitation: number; time: string } }>(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,precipitation&models=meteoswiss_icon_ch1&timezone=Europe%2FZurich`,
  )
  return j.current
}

/** Départs à venir d'une gare, avec retards */
export async function departures(station = 'Bern', limit = 30) {
  const j = await getJSON<{ stationboard: { stop: { delay: number | null } }[] }>(
    `https://transport.opendata.ch/v1/stationboard?station=${encodeURIComponent(station)}&limit=${limit}`,
  )
  const total = j.stationboard.length
  const late = j.stationboard.filter((s) => (s.stop.delay ?? 0) > 0).length
  return { total, late }
}

export async function bitcoinCHF() {
  const j = await getJSON<{ quotes: { CHF: { price: number } } }>(
    'https://api.coinpaprika.com/v1/tickers/btc-bitcoin?quotes=CHF',
  )
  return j.quotes.CHF.price
}

export async function sun(lat = BERN.lat, lon = BERN.lon) {
  const j = await getJSON<{ results: { sunrise: string; sunset: string } }>(
    `https://api.sunrise-sunset.org/json?lat=${lat}&lng=${lon}&formatted=0`,
  )
  return { sunrise: new Date(j.results.sunrise), sunset: new Date(j.results.sunset) }
}

/** Données relayées chaque nuit par GitHub Actions (voir scripts/fetch-relay.mjs) */
export interface Relay {
  generatedAt: string
  quake: { time: string; place: string; magnitude: number } | null
  energy: { time: string; renewableShare: number | null; nuclearShare: number | null } | null
  avalanche: { maxLevel: number | null; validFrom: string | null } | null
  /** température de surface des lacs (Alplakes) : clé du plan d'eau → [[epoch s, °C], ...] */
  lakes?: Record<string, [number, number][] | null>
  atlas: {
    zurichDogs: { name: string; count: number }[]
    zurichDogsYear: string
    baselToilets: number | null
    baselDogSigns: number | null
    stGallenBins: number | null
    fondueRaclette: number | null
    /** [lat, lon, info] */
    points?: {
      baselToilets: [number, number, string | null][]
      baselDogSigns: [number, number, 'interdit' | 'laisse'][]
      stGallenBins: [number, number, string | null][]
    }
  }
}

export async function relay(): Promise<Relay> {
  return getJSON<Relay>(`${import.meta.env.BASE_URL}data/relay.json?v=${__BUILD__}`)
}

// ---------- mise en forme ----------

const nf1 = new Intl.NumberFormat('fr-CH', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const nf0 = new Intl.NumberFormat('fr-CH', { maximumFractionDigits: 0 })
export const fmt1 = (n: number) => nf1.format(n)
export const fmt0 = (n: number) => nf0.format(n)
export const hhmm = (d: Date) => d.toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' })
export const dayTime = (iso: string) =>
  new Date(iso).toLocaleString('fr-CH', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' })

/** Codes météo WMO → français */
export function weatherLabel(code: number): string {
  if (code === 0) return 'ciel dégagé'
  if (code <= 2) return 'peu nuageux'
  if (code === 3) return 'couvert'
  if (code <= 48) return 'brouillard'
  if (code <= 57) return 'bruine'
  if (code <= 67) return 'pluie'
  if (code <= 77) return 'neige'
  if (code <= 82) return 'averses'
  if (code <= 86) return 'averses de neige'
  return 'orage'
}
