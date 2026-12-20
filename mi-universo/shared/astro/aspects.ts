/**
 * Aspectos mayores (ptolemaicos) entre puntos de la carta.
 * Orbes moderados y habituales; los luminares (Sol y Luna) suman 2°.
 */
import { angleDiff, type PointId } from './zodiac';

export type AspectId = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';

export const ASPECTS: { id: AspectId; angle: number; orb: number }[] = [
  { id: 'conjunction', angle: 0, orb: 8 },
  { id: 'sextile', angle: 60, orb: 4 },
  { id: 'square', angle: 90, orb: 7 },
  { id: 'trine', angle: 120, orb: 7 },
  { id: 'opposition', angle: 180, orb: 8 },
];

export interface Aspect {
  a: PointId;
  b: PointId;
  type: AspectId;
  /** Distancia exacta al aspecto en grados. */
  orb: number;
}

const LUMINARIES = new Set<PointId>(['sun', 'moon']);

export function findAspects(points: { id: PointId; lon: number }[]): Aspect[] {
  const out: Aspect[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const p = points[i];
      const q = points[j];
      // Asc y MC entre sí siempre forman un ángulo fijo por construcción: no se informa.
      if ((p.id === 'asc' || p.id === 'mc') && (q.id === 'asc' || q.id === 'mc')) continue;
      const sep = Math.abs(angleDiff(p.lon, q.lon));
      const bonus = LUMINARIES.has(p.id) || LUMINARIES.has(q.id) ? 2 : 0;
      const angleBonus = p.id === 'asc' || p.id === 'mc' || q.id === 'asc' || q.id === 'mc' ? -2 : 0;
      for (const asp of ASPECTS) {
        const orb = Math.abs(sep - asp.angle);
        if (orb <= asp.orb + bonus + angleBonus) {
          out.push({ a: p.id, b: q.id, type: asp.id, orb: Math.round(orb * 100) / 100 });
          break;
        }
      }
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}
