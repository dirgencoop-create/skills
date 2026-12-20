/**
 * Búsqueda de ciudades sin APIs externas ni costos.
 *
 * Datos: all-the-cities (GeoNames, ciudades de 1000+ habitantes, ~135.000),
 * licencia CC BY 4.0 de GeoNames. Zona horaria IANA por coordenadas:
 * @photostructure/tz-lookup (CC0). Para Argentina se muestra la provincia.
 */
import { createRequire } from 'node:module';
import tzlookup from '@photostructure/tz-lookup';

const require = createRequire(import.meta.url);

interface RawCity {
  cityId: number; name: string; altName: string; country: string; adminCode: string; population: number;
  loc: { coordinates: [number, number] };
}
export interface Place {
  id: number; name: string; region: string | null; country: string; countryName: string;
  latitude: number; longitude: number; timezone: string; population: number;
}

const AR_PROVINCES: Record<string, string> = {
  '01': 'Buenos Aires', '02': 'Catamarca', '03': 'Chaco', '04': 'Chubut', '05': 'Córdoba', '06': 'Corrientes',
  '07': 'Ciudad Autónoma de Buenos Aires', '08': 'Entre Ríos', '09': 'Formosa', '10': 'Jujuy', '11': 'La Pampa',
  '12': 'La Rioja', '13': 'Mendoza', '14': 'Misiones', '15': 'Neuquén', '16': 'Río Negro', '17': 'Salta',
  '18': 'San Juan', '19': 'San Luis', '20': 'Santa Cruz', '21': 'Santa Fe', '22': 'Santiago del Estero',
  '23': 'Tierra del Fuego', '24': 'Tucumán',
};

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const countryNames = new Intl.DisplayNames(['es'], { type: 'region' });

let index: { key: string; c: RawCity }[] | null = null;
function getIndex() {
  if (!index) {
    const cities = require('all-the-cities') as RawCity[];
    index = cities.map((c) => ({ key: fold(c.name), c })).sort((a, b) => b.c.population - a.c.population);
  }
  return index;
}

function toPlace(c: RawCity): Place {
  const [lng, lat] = c.loc.coordinates;
  let countryName = c.country;
  try { countryName = countryNames.of(c.country) ?? c.country; } catch { /* código no estándar */ }
  return {
    id: c.cityId, name: c.name,
    region: c.country === 'AR' ? AR_PROVINCES[c.adminCode] ?? null : null,
    country: c.country, countryName, latitude: lat, longitude: lng, timezone: tzlookup(lat, lng), population: c.population,
  };
}

export function searchPlaces(query: string, limit = 8): Place[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const idx = getIndex();
  const out: RawCity[] = [];
  for (const e of idx) { if (e.key.startsWith(q)) { out.push(e.c); if (out.length >= limit) break; } }
  if (out.length < limit) {
    for (const e of idx) {
      if (!e.key.startsWith(q) && e.key.includes(q)) { out.push(e.c); if (out.length >= limit) break; }
    }
  }
  return out.map(toPlace);
}

export function placeById(id: number): Place | null {
  const e = getIndex().find((x) => x.c.cityId === id);
  return e ? toPlace(e.c) : null;
}
