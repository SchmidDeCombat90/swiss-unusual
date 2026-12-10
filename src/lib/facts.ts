// Réservoir de chiffres insolites, calculés à partir des données du site.
// À chaque chargement, l'accueil en tire quelques-uns au hasard.
import type { Relay } from './api'
import { fmt0, fmt1 } from './api'
import type { CommunesFile, Quake, SwissVote, VotesFile } from './data'
import { CANTON_ABBR } from './data'

export interface Fact { id: string; big: string; text: string; strong?: string }

export const shuffle = <T,>(xs: T[]): T[] => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)]

const ROMAND = [10, 22, 23, 24, 25, 26]
function gap(v: SwissVote) {
  const avg = (xs: (number | null)[]) => { const v2 = xs.filter((x): x is number => x != null); return v2.length ? v2.reduce((a, b) => a + b, 0) / v2.length : null }
  const r = avg(ROMAND.map((id) => v.c[id - 1]))
  const a = avg(v.c.map((p, i) => (!ROMAND.includes(i + 1) && i + 1 !== 21 ? p : null)))
  return r == null || a == null ? null : r - a
}

export function buildFacts(d: {
  relay?: Relay
  communes?: CommunesFile
  votes?: VotesFile
  swissvotes?: SwissVote[]
  quakes?: Quake[]
}): Fact[] {
  const f: Fact[] = []
  const { relay, communes, votes, swissvotes, quakes } = d
  const cname = (c: { name: string; canton: number }) => `${c.name} (${CANTON_ABBR[c.canton - 1]})`

  if (relay) {
    const a = relay.atlas
    const dogs = a.zurichDogs
    if (dogs[0]) f.push({ id: 'dog1', big: fmt0(dogs[0].count), text: `chiens s'appellent ${dogs[0].name} à Zurich. C'est le nom n° 1 de la ville.`, strong: dogs[0].name })
    if (dogs.length > 3) {
      const o = pick(dogs.slice(1, 10))
      f.push({ id: 'dogN', big: fmt0(o.count), text: `chiens s'appellent ${o.name} à Zurich. Pas assez pour détrôner ${dogs[0].name}.`, strong: o.name })
    }
    if (a.stGallenBins) f.push({ id: 'sg', big: fmt0(a.stGallenBins), text: 'distributeurs de sacs à crottes recensés par la ville de Saint-Gall.' })
    if (a.fondueRaclette) f.push({ id: 'fondue', big: fmt0(a.fondueRaclette), text: 'lieux signalés « fondue » ou « raclette » dans OpenStreetMap, pour toute la Suisse. Il en manque.' })
    if (a.baselToilets) f.push({ id: 'wc', big: fmt0(a.baselToilets), text: 'toilettes publiques à Bâle-Ville. Les adresses sont sur la carte de l\'atlas.' })
    const ban = a.points?.baselDogSigns.filter((p) => p[2] === 'interdit').length
    if (ban) f.push({ id: 'ban', big: fmt0(ban), text: 'endroits interdits aux chiens à Bâle-Ville.' })
    if (relay.avalanche?.maxLevel) f.push({ id: 'aval', big: `${relay.avalanche.maxLevel} / 5`, text: 'degré de danger d\'avalanche le plus élevé en Suisse aujourd\'hui, selon le SLF.' })
  }

  if (communes) {
    const cs = communes.communes
    const priced = cs.filter((c) => c.price != null)
    const max = priced.reduce((a, b) => (b.price! > a.price! ? b : a))
    const min = priced.reduce((a, b) => (b.price! < a.price! ? b : a))
    f.push({ id: 'elecMax', big: `${fmt1(max.price!)} ct`, text: `le kWh à ${cname(max)} en ${communes.priceYear} : l'électricité la plus chère de Suisse.`, strong: max.name })
    f.push({ id: 'elecMin', big: `${fmt1(min.price!)} ct`, text: `le kWh à ${cname(min)} en ${communes.priceYear} : l'électricité la moins chère de Suisse.`, strong: min.name })
    f.push({ id: 'elecGap', big: `×${fmt1(max.price! / min.price!)}`, text: `l'écart de prix de l'électricité entre ${max.name} et ${min.name}.` })
    const up = priced.filter((c) => c.pricePrev).map((c) => ({ c, r: (c.price! - c.pricePrev!) / c.pricePrev! })).sort((a, b) => b.r - a.r)[0]
    if (up) f.push({ id: 'elecUp', big: `+${fmt0(up.r * 100)} %`, text: `hausse du prix de l'électricité à ${cname(up.c)} entre ${communes.pricePrevYear} et ${communes.priceYear}. Le record.`, strong: up.c.name })
    const withPop = cs.filter((c) => c.pop)
    if (withPop.length) {
      const small = withPop.reduce((a, b) => (b.pop! < a.pop! ? b : a))
      f.push({ id: 'small', big: fmt0(small.pop!), text: `habitants : ${cname(small)} est la plus petite commune de Suisse.`, strong: small.name })
      const tiny = withPop.filter((c) => c.pop! < 100).length
      f.push({ id: 'tiny', big: fmt0(tiny), text: 'communes suisses comptent moins de 100 habitants.' })
    }
    f.push({ id: 'ncom', big: fmt0(cs.length), text: 'communes politiques en Suisse en 2026, d\'après les contours de l\'OFS.' })
  }

  if (communes && votes) {
    const byId = new Map(communes.communes.map((c) => [c.id, c]))
    const entries = Object.entries(votes.communes).filter(([, v]) => v.n >= 200).map(([id, v]) => ({ c: byId.get(Number(id)), v })).filter((x) => x.c)
    const most = entries.reduce((a, b) => (b.v.agree > a.v.agree ? b : a))
    const least = entries.reduce((a, b) => (b.v.agree < a.v.agree ? b : a))
    f.push({ id: 'agreeMax', big: `${most.v.agree} %`, text: `des votations : ${cname(most.c!)} vote le plus souvent comme la majorité des Suisses. La commune la plus « moyenne ».`, strong: most.c!.name })
    f.push({ id: 'agreeMin', big: `${least.v.agree} %`, text: `seulement : ${cname(least.c!)} est la commune qui vote le moins souvent comme la Suisse.`, strong: least.c!.name })
  }

  if (swissvotes?.length) {
    const sv = swissvotes.filter((v) => v.ch != null)
    const low = sv.reduce((a, b) => (b.ch < a.ch ? b : a))
    const high = sv.reduce((a, b) => (b.ch > a.ch ? b : a))
    f.push({ id: 'voteLow', big: `${fmt1(low.ch)} %`, text: `de oui en ${low.d.slice(0, 4)} pour « ${low.t} ». Le record de l'impopularité.` })
    f.push({ id: 'voteHigh', big: `${fmt1(high.ch)} %`, text: `de oui en ${high.d.slice(0, 4)} pour « ${high.t} ». Le record de l'unanimité.` })
    f.push({ id: 'nVotes', big: fmt0(sv.length), text: `votations fédérales depuis ${sv[0].d.slice(0, 4)}.` })
    const g = sv.map((v) => ({ v, g: gap(v) })).filter((x) => x.g != null).sort((a, b) => Math.abs(b.g!) - Math.abs(a.g!))[0]
    if (g) f.push({ id: 'rosti', big: `${fmt0(Math.abs(g.g!))} pts`, text: `d'écart entre Romands et Alémaniques en ${g.v.d.slice(0, 4)} sur « ${g.v.t} ». Le plus gros Röstigraben.` })
  }

  if (quakes?.length) {
    const ch = quakes.filter((q) => / [A-Z]{2}$/.test(q[4]) && !/ (D|F|I|A)$/.test(q[4]))
    if (ch.length) {
      const big = ch.reduce((a, b) => (b[3] > a[3] ? b : a))
      f.push({ id: 'quake', big: `M ${fmt1(big[3])}`, text: `le plus fort séisme en Suisse depuis 1975 : ${big[4]}, en ${big[0].slice(0, 4)}.` })
    }
    f.push({ id: 'nQuakes', big: fmt0(quakes.length), text: 'séismes de magnitude 2,5 ou plus en Suisse et autour depuis 1975.' })
  }
  return f
}
