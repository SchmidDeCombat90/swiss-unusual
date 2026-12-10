// Fichiers préparés au build (scripts/fetch-static.mjs), chargés une seule fois et partagés entre modules.
import type { Topology, GeometryCollection } from 'topojson-specification'

export interface Commune {
  id: number
  name: string
  canton: number
  lat: number
  lon: number
  pop: number | null
  price: number | null
  pricePrev: number | null
  rank: number | null
}
export interface CommunesFile { priceYear: string; pricePrevYear: string; median: number; ranked: number; communes: Commune[] }

export interface VoteRef { d: string; t: string; ch: number }
export interface CommuneVotes { n: number; agree: number; closest: [number, number]; max: [number, number]; min: [number, number] }
export interface VotesFile { from: string; to: string; votes: VoteRef[]; communes: Record<string, CommuneVotes> }

/** o : numéro du fichier de résultats par commune (data/vc/<o>.json), pour les votations depuis 1981 */
export interface SwissVote { n: string; d: string; t: string; ch: number; ok: boolean; c: (number | null)[]; o?: number }
/** [date ISO, lat, lon, magnitude, lieu] */
export type Quake = [string, number, number, number, string]
export interface Raclette { name: string; lat: number; lon: number; town: string | null; kind?: 'fondue' | 'swiss' }

export type ChTopo = Topology<{
  country: GeometryCollection
  cantons: GeometryCollection
  municipalities: GeometryCollection
  lakes: GeometryCollection
}>

const cache = new Map<string, Promise<unknown>>()
function load<T>(file: string): Promise<T> {
  if (!cache.has(file)) {
    cache.set(
      file,
      fetch(`${import.meta.env.BASE_URL}data/${file}?v=${__BUILD__}`).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} ${file}`)
        return r.json()
      }),
    )
  }
  return cache.get(file) as Promise<T>
}

export const loadCommunes = () => load<CommunesFile>('communes.json')
export const loadVotes = () => load<VotesFile>('votes-communes.json')
export const loadSwissVotes = () => load<SwissVote[]>('swissvotes.json')
export const loadQuakes = () => load<Quake[]>('quakes.json')
export const loadRaclette = () => load<Raclette[]>('raclette.json').catch(() => [] as Raclette[])
export const loadTopo = () => load<ChTopo>('ch.topo.json')
/** Résultats d'une votation par commune (id OFS → % de oui) */
export const loadVoteCommunes = (i: number) => load<Record<string, number>>(`vc/${i}.json`)

/** Distance en km entre deux points (formule de haversine) */
export function km(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

export function nearest<T>(items: T[], lat: number, lon: number, pos: (t: T) => [number, number]): { item: T; km: number } | null {
  let best: { item: T; km: number } | null = null
  for (const it of items) {
    const [a, b] = pos(it)
    const d = km(lat, lon, a, b)
    if (!best || d < best.km) best = { item: it, km: d }
  }
  return best
}

export const CANTON_ABBR = ['ZH', 'BE', 'LU', 'UR', 'SZ', 'OW', 'NW', 'GL', 'ZG', 'FR', 'SO', 'BS', 'BL', 'SH', 'AR', 'AI', 'SG', 'GR', 'AG', 'TG', 'TI', 'VD', 'VS', 'NE', 'GE', 'JU']
export const CANTON_NAME = ['Zurich', 'Berne', 'Lucerne', 'Uri', 'Schwytz', 'Obwald', 'Nidwald', 'Glaris', 'Zoug', 'Fribourg', 'Soleure', 'Bâle-Ville', 'Bâle-Campagne', 'Schaffhouse', 'Appenzell Rh.-Ext.', 'Appenzell Rh.-Int.', 'Saint-Gall', 'Grisons', 'Argovie', 'Thurgovie', 'Tessin', 'Vaud', 'Valais', 'Neuchâtel', 'Genève', 'Jura']

export const dateFr = (iso: string) => new Date(iso + (iso.length === 10 ? 'T12:00:00' : 'Z')).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })
