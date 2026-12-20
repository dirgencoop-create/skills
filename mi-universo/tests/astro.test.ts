/**
 * Pruebas del motor astrológico.
 * Valores de referencia: efemérides públicas (USNO / NASA) para equinoccios,
 * solsticios y fases lunares; validaciones geométricas independientes para
 * Ascendente, Medio Cielo y cúspides Placidus.
 */
import { describe, it, expect } from 'vitest';
import * as A from 'astronomy-engine';
import {
  eclipticLongitude, computeHouses, houseOf, horizonOfEclipticPoint, localToUtc,
  computeNatalChart, lunarPhasesBetween, moonNow, signOf, angleDiff, findAspects,
  trueObliquity, localSiderealDegrees, phaseNameFromAngle, DEG, RAD,
} from '../shared/astro';

const minutes = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) / 60000;

describe('posiciones planetarias', () => {
  it('Sol en 0° Aries en el equinoccio de marzo 2024 (20/03 03:06 UTC)', () => {
    const lon = eclipticLongitude('sun', new Date('2024-03-20T03:06:00Z'));
    expect(Math.abs(angleDiff(lon, 0))).toBeLessThan(0.02);
  });
  it('Sol en 0° Cáncer en el solsticio de junio 2024 (20/06 20:51 UTC)', () => {
    const lon = eclipticLongitude('sun', new Date('2024-06-20T20:51:00Z'));
    expect(Math.abs(angleDiff(lon, 90))).toBeLessThan(0.02);
  });
  it('Mercurio retrógrado en Aries el 10/04/2024', () => {
    const c = computeNatalChart({ year: 2024, month: 4, day: 10, hour: 12, minute: 0, latitude: 0, longitude: 0, timezone: 'UTC' });
    const m = c.planets.find((p) => p.id === 'mercury')!;
    expect(m.retrograde).toBe(true);
    expect(m.sign).toBe('aries');
  });
  it('Júpiter en Géminis (jun 2024), Saturno en Piscis, Plutón en Acuario (dic 2024)', () => {
    expect(signOf(eclipticLongitude('jupiter', new Date('2024-06-15T00:00:00Z')))).toBe('gemini');
    expect(signOf(eclipticLongitude('saturn', new Date('2024-06-15T00:00:00Z')))).toBe('pisces');
    expect(signOf(eclipticLongitude('pluto', new Date('2024-12-15T00:00:00Z')))).toBe('aquarius');
  });
  it('Sol y Luna conjuntos en el eclipse solar del 08/04/2024 (≈19° Aries)', () => {
    const d = new Date('2024-04-08T18:21:00Z');
    const s = eclipticLongitude('sun', d);
    const m = eclipticLongitude('moon', d);
    expect(Math.abs(angleDiff(s, m))).toBeLessThan(0.1);
    expect(signOf(s)).toBe('aries');
    expect(s % 30).toBeGreaterThan(18.5);
    expect(s % 30).toBeLessThan(20);
  });
});

describe('zona horaria histórica y UTC', () => {
  it('Buenos Aires 2015: UTC-3 sin horario de verano', () => {
    const r = localToUtc({ year: 2015, month: 6, day: 1, hour: 10, minute: 0 }, 'America/Argentina/Buenos_Aires');
    expect(r.offsetMinutes).toBe(-180);
    expect(r.utc.toISOString()).toBe('2015-06-01T13:00:00.000Z');
  });
  it('Buenos Aires enero 2008: horario de verano (UTC-2)', () => {
    const r = localToUtc({ year: 2008, month: 1, day: 15, hour: 10, minute: 0 }, 'America/Argentina/Buenos_Aires');
    expect(r.offsetMinutes).toBe(-120);
    expect(r.isDst).toBe(true);
  });
  it('Buenos Aires enero 1990: horario de verano (UTC-2)', () => {
    const r = localToUtc({ year: 1990, month: 1, day: 15, hour: 10, minute: 0 }, 'America/Argentina/Buenos_Aires');
    expect(r.offsetMinutes).toBe(-120);
  });
  it('Madrid en verano 1985: UTC+2', () => {
    expect(localToUtc({ year: 1985, month: 7, day: 1, hour: 12, minute: 0 }, 'Europe/Madrid').offsetMinutes).toBe(120);
  });
  it('detecta hora inexistente (salto de primavera)', () => {
    const r = localToUtc({ year: 2023, month: 3, day: 12, hour: 2, minute: 30 }, 'America/New_York');
    expect(r.warnings).toContain('nonexistent-local-time');
  });
  it('detecta hora ambigua (atraso de otoño) y da la alternativa', () => {
    const r = localToUtc({ year: 2023, month: 11, day: 5, hour: 1, minute: 30 }, 'America/New_York');
    expect(r.warnings).toContain('ambiguous-local-time');
    expect(r.alternativeUtc).toBeDefined();
    expect(minutes(r.utc, r.alternativeUtc!)).toBe(60);
  });
  it('rechaza zonas inválidas', () => {
    expect(() => localToUtc({ year: 2000, month: 1, day: 1, hour: 0, minute: 0 }, 'Marte/Olympus')).toThrow();
  });
});

describe('ángulos y casas', () => {
  const cases: [number, number, string][] = [
    [-34.6037, -58.3816, '1990-05-12T17:30:00Z'], // Buenos Aires
    [-31.4201, -64.1888, '1978-09-30T04:45:00Z'], // Córdoba
    [51.5074, -0.1278, '2000-01-01T12:00:00Z'],   // Londres
    [40.4168, -3.7038, '1985-11-03T02:10:00Z'],   // Madrid
    [-54.8019, -68.303, '1975-07-20T08:00:00Z'],  // Ushuaia
    [19.4326, -99.1332, '1995-02-14T23:59:00Z'],  // CDMX
  ];
  for (const [lat, lng, iso] of cases) {
    it(`Asc en el horizonte este y MC en el meridiano (${lat}, ${lng})`, () => {
      const d = new Date(iso);
      const h = computeHouses(d, lat, lng);
      const asc = horizonOfEclipticPoint(h.asc, d, lat, lng);
      expect(Math.abs(asc.altitude)).toBeLessThan(0.01);
      expect(asc.azimuth).toBeGreaterThan(0);
      expect(asc.azimuth).toBeLessThan(180);
      const mc = horizonOfEclipticPoint(h.mc, d, lat, lng);
      expect(mc.altitude).toBeGreaterThan(0);
      const az = mc.azimuth % 360;
      expect(Math.min(Math.abs(az - 180), az, 360 - az)).toBeLessThan(0.01);
    });
    it(`Placidus cumple la división de semiarcos (${lat}, ${lng})`, () => {
      const d = new Date(iso);
      const h = computeHouses(d, lat, lng);
      expect(h.system).toBe('placidus');
      const eps = trueObliquity(d);
      const ramc = localSiderealDegrees(d, lng);
      const check = (lon: number, fraction: number, above: boolean) => {
        const ra = ((Math.atan2(Math.sin(lon * DEG) * Math.cos(eps * DEG), Math.cos(lon * DEG)) * RAD) + 360) % 360;
        const dec = Math.asin(Math.sin(eps * DEG) * Math.sin(lon * DEG)) * RAD;
        const dsa = Math.acos(-Math.tan(lat * DEG) * Math.tan(dec * DEG)) * RAD;
        const expected = above ? ramc + fraction * dsa : ramc + 180 - fraction * (180 - dsa);
        expect(Math.abs(angleDiff(ra, expected))).toBeLessThan(1e-6);
      };
      check(h.cusps[10], 1 / 3, true);  // casa 11
      check(h.cusps[11], 2 / 3, true);  // casa 12
      check(h.cusps[1], 2 / 3, false);  // casa 2
      check(h.cusps[2], 1 / 3, false);  // casa 3
      // casas opuestas
      for (let i = 0; i < 6; i++) expect(Math.abs(angleDiff(h.cusps[i] + 180, h.cusps[i + 6]))).toBeLessThan(1e-9);
      expect(houseOf(h.asc + 0.01, h.cusps)).toBe(1);
      expect(houseOf(h.mc + 0.01, h.cusps)).toBe(10);
    });
  }
  it('en latitud polar cae a casas iguales e informa', () => {
    const h = computeHouses(new Date('2000-06-21T12:00:00Z'), 78.22, 15.65); // Svalbard
    expect(h.system).toBe('equal');
    expect(h.fallbackReason).toBe('polar-latitude');
  });
});

describe('carta natal', () => {
  const base = { year: 1990, month: 5, day: 12, latitude: -34.6037, longitude: -58.3816, timezone: 'America/Argentina/Buenos_Aires' };

  it('con hora conocida incluye Asc, MC, 12 casas, casas por planeta y Sol en Tauro', () => {
    const c = computeNatalChart({ ...base, hour: 14, minute: 30 });
    expect(c.timeKnown).toBe(true);
    expect(c.utc).toBe('1990-05-12T17:30:00.000Z');
    expect(c.angles).not.toBeNull();
    expect(c.houses!.cusps).toHaveLength(12);
    expect(c.planets).toHaveLength(10);
    expect(c.planets.every((p) => p.house! >= 1 && p.house! <= 12)).toBe(true);
    expect(c.planets.find((p) => p.id === 'sun')!.sign).toBe('taurus');
    expect(c.unavailable).toEqual([]);
  });

  it('con hora desconocida no inventa Asc ni casas', () => {
    const c = computeNatalChart({ ...base, hour: null, minute: null });
    expect(c.timeKnown).toBe(false);
    expect(c.angles).toBeNull();
    expect(c.houses).toBeNull();
    expect(c.planets.every((p) => p.house === null)).toBe(true);
    expect(c.unavailable).toEqual(expect.arrayContaining(['asc', 'mc', 'houses', 'moon-aspects']));
    expect(c.aspects.some((a) => a.a === 'moon' || a.b === 'moon')).toBe(false);
  });

  it('con hora desconocida marca los dos signos posibles si la Luna cambió de signo ese día', () => {
    // Buscamos en 2001 un día en que la Luna cambia de signo en Buenos Aires.
    let found = false;
    for (let d = 1; d <= 28 && !found; d++) {
      const c = computeNatalChart({ ...base, year: 2001, month: 2, day: d, hour: null, minute: null });
      const moon = c.planets.find((p) => p.id === 'moon')!;
      if (moon.possibleSigns) {
        found = true;
        expect(moon.possibleSigns[0]).not.toBe(moon.possibleSigns[1]);
        expect(c.warnings).toContain('moon-sign-uncertain');
      }
    }
    expect(found).toBe(true);
  });

  it('el balance de elementos suma los pesos esperados', () => {
    const c = computeNatalChart({ ...base, hour: 14, minute: 30 });
    const total = Object.values(c.balance.elements).reduce((a, b) => a + b, 0);
    expect(total).toBe(3 + 3 + 3 + 5); // Sol, Luna, Asc + 5 personales/sociales
  });

  it('valida datos de entrada', () => {
    expect(() => computeNatalChart({ ...base, year: 1500, hour: 1, minute: 0 })).toThrow();
    expect(() => computeNatalChart({ ...base, hour: 12, minute: null })).toThrow();
  });
});

describe('aspectos', () => {
  it('detecta trígono y cuadratura con su orbe', () => {
    const r = findAspects([{ id: 'venus', lon: 10 }, { id: 'mars', lon: 132 }, { id: 'saturn', lon: 101 }]);
    expect(r.find((a) => a.a === 'venus' && a.b === 'mars')?.type).toBe('trine');
    expect(r.find((a) => a.a === 'venus' && a.b === 'saturn')?.type).toBe('square');
  });
  it('no informa aspectos fuera de orbe', () => {
    expect(findAspects([{ id: 'venus', lon: 0 }, { id: 'mars', lon: 45 }])).toHaveLength(0);
  });
});

describe('calendario lunar', () => {
  it('encuentra luna llena 25/01/2024 17:54 UTC y luna nueva 08/04/2024 18:21 UTC', () => {
    const jan = lunarPhasesBetween(new Date('2024-01-20T00:00:00Z'), new Date('2024-01-31T00:00:00Z'));
    const full = jan.find((e) => e.quarter === 'full')!;
    expect(minutes(new Date(full.time), new Date('2024-01-25T17:54:00Z'))).toBeLessThan(3);
    expect(full.moonSign).toBe('leo');
    const apr = lunarPhasesBetween(new Date('2024-04-05T00:00:00Z'), new Date('2024-04-10T00:00:00Z'));
    const nm = apr.find((e) => e.quarter === 'new')!;
    expect(minutes(new Date(nm.time), new Date('2024-04-08T18:21:00Z'))).toBeLessThan(3);
    expect(nm.moonSign).toBe('aries');
  });
  it('devuelve las 4 fases en orden en un mes', () => {
    const r = lunarPhasesBetween(new Date('2025-03-01T00:00:00Z'), new Date('2025-03-31T00:00:00Z'));
    expect(r.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < r.length; i++) expect(new Date(r[i].time) > new Date(r[i - 1].time)).toBe(true);
  });
  it('moonNow es coherente con astronomy-engine', () => {
    const d = new Date('2024-01-25T17:54:00Z');
    const m = moonNow(d);
    expect(m.phase).toBe('full');
    expect(m.illumination).toBeGreaterThan(0.99);
    expect(Math.abs(m.angle - A.MoonPhase(A.MakeTime(d)))).toBeLessThan(1e-9);
  });
  it('nombra fases intermedias', () => {
    expect(phaseNameFromAngle(45)).toBe('waxing-crescent');
    expect(phaseNameFromAngle(135)).toBe('waxing-gibbous');
    expect(phaseNameFromAngle(225)).toBe('waning-gibbous');
    expect(phaseNameFromAngle(315)).toBe('waning-crescent');
  });
});
