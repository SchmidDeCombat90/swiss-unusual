import { CITIES, type City } from '../lib/places'

/** Sélecteur de ville, partagé par « En direct » et « Baignade ou fondue ? » */
export function CityPicker({ city, setCity, id }: { city: City; setCity: (id: string) => void; id: string }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--al-space-3)' }}>
      <label htmlFor={id} style={{ fontWeight: 600 }}>Ville</label>
      <select id={id} className="pick" value={city.id} onChange={(e) => setCity(e.target.value)}>
        {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </div>
  )
}
