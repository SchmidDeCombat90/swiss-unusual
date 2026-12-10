// Villes proposées pour « En direct » et « Baignade ou fondue ? », avec la gare utilisée pour les départs.
import { getJSON } from './api'
import { km } from './data'
import spotsJson from '../data/spots.json'

export interface City { id: string; name: string; station: string; lat: number; lon: number; canton: string }

export const CITIES: City[] = [
  { id: 'bern', name: 'Berne', station: 'Bern', lat: 46.9489, lon: 7.4391, canton: 'BE' },
  { id: 'zurich', name: 'Zurich', station: 'Zürich HB', lat: 47.3779, lon: 8.5403, canton: 'ZH' },
  { id: 'geneve', name: 'Genève', station: 'Genève', lat: 46.2102, lon: 6.1424, canton: 'GE' },
  { id: 'bale', name: 'Bâle', station: 'Basel SBB', lat: 47.5476, lon: 7.5897, canton: 'BS' },
  { id: 'lausanne', name: 'Lausanne', station: 'Lausanne', lat: 46.5168, lon: 6.6291, canton: 'VD' },
  { id: 'lucerne', name: 'Lucerne', station: 'Luzern', lat: 47.0502, lon: 8.3102, canton: 'LU' },
  { id: 'stgall', name: 'Saint-Gall', station: 'St. Gallen', lat: 47.4233, lon: 9.3698, canton: 'SG' },
  { id: 'lugano', name: 'Lugano', station: 'Lugano', lat: 46.0055, lon: 8.9469, canton: 'TI' },
  { id: 'bienne', name: 'Bienne', station: 'Biel/Bienne', lat: 47.1324, lon: 7.2425, canton: 'BE' },
  { id: 'fribourg', name: 'Fribourg', station: 'Fribourg/Freiburg', lat: 46.8031, lon: 7.1513, canton: 'FR' },
  { id: 'neuchatel', name: 'Neuchâtel', station: 'Neuchâtel', lat: 46.9967, lon: 6.9356, canton: 'NE' },
  { id: 'sion', name: 'Sion', station: 'Sion', lat: 46.2273, lon: 7.3594, canton: 'VS' },
  { id: 'coire', name: 'Coire', station: 'Chur', lat: 46.8532, lon: 9.5288, canton: 'GR' },
  { id: 'thoune', name: 'Thoune', station: 'Thun', lat: 46.7548, lon: 7.6296, canton: 'BE' },
  { id: 'winterthour', name: 'Winterthour', station: 'Winterthur', lat: 47.5002, lon: 8.7237, canton: 'ZH' },
  { id: 'zoug', name: 'Zoug', station: 'Zug', lat: 47.1736, lon: 8.5154, canton: 'ZG' },
]

export const cityById = (id: string) => CITIES.find((c) => c.id === id) ?? CITIES[0]

/** Stations hydrologiques de l'OFEV qui mesurent la température, avec la dernière valeur (existenz.ch, direct) */
export interface Water { id: string; station: string; body: string; type: 'lake' | 'river'; lat: number; lon: number; temp: number; time: number }

export async function waters(): Promise<Water[]> {
  const [locs, latest] = await Promise.all([
    getJSON<{ payload: Record<string, { details: { name: string; 'water-body-name': string; 'water-body-type': string; lat: number; lon: number } }> }>(
      'https://api.existenz.ch/apiv1/hydro/locations',
    ),
    getJSON<{ payload: { loc: string; val: number; timestamp: number }[] }>('https://api.existenz.ch/apiv1/hydro/latest?parameters=temperature'),
  ])
  return latest.payload
    .map((x) => {
      const d = locs.payload[x.loc]?.details
      return d
        ? { id: x.loc, station: d.name, body: d['water-body-name'], type: d['water-body-type'] === 'lake' ? 'lake' : 'river', lat: d.lat, lon: d.lon, temp: x.val, time: x.timestamp } as Water
        : null
    })
    .filter((w): w is Water => w != null)
    .sort((a, b) => a.body.localeCompare(b.body, 'fr') || a.station.localeCompare(b.station, 'fr'))
}

export function nearestWater(list: Water[], lat: number, lon: number, preferLake = false): Water | null {
  let best: Water | null = null
  let bestD = Infinity
  for (const w of list) {
    // un lac à moins de 1,5 fois la distance de la rivière la plus proche est préféré pour la baignade
    const d = km(lat, lon, w.lat, w.lon) * (preferLake && w.type === 'lake' ? 0.66 : 1)
    if (d < bestD) { best = w; bestD = d }
  }
  return best
}

/** Mémorise un choix de l'utilisateur dans ce navigateur (sans planter si le stockage est bloqué). */
export function remember(key: string, value?: string): string | null {
  try {
    if (value !== undefined) localStorage.setItem(key, value)
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

// Un plan d'eau emblématique par canton (src/data/spots.json, partagé avec le script nocturne)
export interface Spot { key: string; canton: string; name: string; place: string; lat: number; lon: number; src: 'ofev' | 'alplakes1d' | 'alplakes3d'; station?: string; lake?: string; model?: string }
export const SPOTS = spotsJson as Spot[]
