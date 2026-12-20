/**
 * Carta natal circular en SVG. El Ascendente se ubica a la izquierda (como en
 * la convención occidental); sin hora conocida, 0° Aries va a la izquierda y
 * no se dibujan casas ni ángulos.
 */
import { SIGNS, SIGN_GLYPH, PLANET_GLYPH, SIGN_ELEMENT, norm360, type NatalChart, type AspectId } from '../../shared/astro';
import { es } from '../../shared/i18n/es';

const C = 200;
const R_OUT = 192;
const R_SIGN_IN = 158;
const R_PLANET = 128;
const R_HOUSE_IN = 78;
const R_ASPECT = 74;

const ELEMENT_FILL: Record<string, string> = { fire: '#f6e1da', earth: '#efe5d8', air: '#f3ece4', water: '#ebe3ef' };
const ASPECT_COLOR: Partial<Record<AspectId, string>> = { trine: '#5b3a6e', sextile: '#b8955a', square: '#8a3448', opposition: '#6e1f33' };

export function ChartWheel({ chart, size = 400 }: { chart: NatalChart; size?: number }) {
  const ref = chart.angles ? chart.angles.asc : 0;
  const ang = (lon: number) => Math.PI + ((lon - ref) * Math.PI) / 180;
  const pt = (lon: number, r: number) => ({ x: C + r * Math.cos(ang(lon)), y: C - r * Math.sin(ang(lon)) });

  // Separación visual de planetas cercanos (mín. 9°), manteniendo el orden.
  const sorted = [...chart.planets].sort((a, b) => a.lon - b.lon);
  const display = sorted.map((p) => ({ p, d: p.lon }));
  for (let iter = 0; iter < 30; iter++) {
    let moved = false;
    for (let i = 0; i < display.length; i++) {
      const a = display[i];
      const b = display[(i + 1) % display.length];
      const gap = norm360(b.d - a.d);
      if (display.length > 1 && gap < 9) {
        const push = (9 - gap) / 2;
        a.d = norm360(a.d - push);
        b.d = norm360(b.d + push);
        moved = true;
      }
    }
    if (!moved) break;
  }

  const sector = (i: number) => {
    const a0 = i * 30, a1 = a0 + 30;
    const p0 = pt(a0, R_OUT), p1 = pt(a1, R_OUT), q1 = pt(a1, R_SIGN_IN), q0 = pt(a0, R_SIGN_IN);
    return `M${p0.x},${p0.y} A${R_OUT},${R_OUT} 0 0 0 ${p1.x},${p1.y} L${q1.x},${q1.y} A${R_SIGN_IN},${R_SIGN_IN} 0 0 1 ${q0.x},${q0.y} Z`;
  };

  const aspects = chart.aspects.filter((a) => a.type !== 'conjunction' && a.a !== 'asc' && a.b !== 'asc' && a.a !== 'mc' && a.b !== 'mc');
  const lonOf = (id: string) => chart.planets.find((p) => p.id === id)?.lon ?? 0;

  return (
    <svg viewBox="0 0 400 400" width="100%" style={{ maxWidth: size }} role="img"
      aria-label="Carta natal circular con signos, planetas y aspectos">
      <defs>
        <radialGradient id="wheelbg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffdf9" />
          <stop offset="100%" stopColor="#f8efe6" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={R_OUT} fill="url(#wheelbg)" stroke="#b8955a" strokeWidth="1" />
      {SIGNS.map((s, i) => {
        const g = pt(i * 30 + 15, (R_OUT + R_SIGN_IN) / 2);
        return (
          <g key={s}>
            <path d={sector(i)} fill={ELEMENT_FILL[SIGN_ELEMENT[s]]} stroke="#d9c39a" strokeWidth=".6" />
            <text x={g.x} y={g.y} textAnchor="middle" dominantBaseline="central" fontSize="17" fill="#6e1f33" className="glyph">
              {SIGN_GLYPH[s]}<title>{es.signs[s]}</title>
            </text>
          </g>
        );
      })}
      {/* marcas cada 5° */}
      {Array.from({ length: 72 }, (_, i) => {
        const a = pt(i * 5, R_SIGN_IN), b = pt(i * 5, R_SIGN_IN - (i % 2 ? 3 : 6));
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#b8955a" strokeWidth=".5" />;
      })}
      <circle cx={C} cy={C} r={R_SIGN_IN} fill="none" stroke="#b8955a" strokeWidth=".8" />
      <circle cx={C} cy={C} r={R_HOUSE_IN} fill="#fffdf9" stroke="#d9c39a" strokeWidth=".8" />

      {chart.houses && chart.houses.cusps.map((cusp, i) => {
        const a = pt(cusp, R_SIGN_IN), b = pt(cusp, R_HOUSE_IN);
        const next = chart.houses!.cusps[(i + 1) % 12];
        const mid = norm360(cusp + norm360(next - cusp) / 2);
        const n = pt(mid, R_HOUSE_IN + 10);
        const angular = i % 3 === 0;
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={angular ? '#6e1f33' : '#c9b48c'} strokeWidth={angular ? 1.3 : .6} />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" fontSize="8.5" fill="#9b8a8f">{i + 1}</text>
          </g>
        );
      })}
      {chart.angles && (['asc', 'mc'] as const).map((k) => {
        const lon = chart.angles![k];
        const lbl = pt(lon, R_OUT + 0.1);
        const inner = pt(lon, R_OUT - 4);
        return (
          <g key={k}>
            <text x={lbl.x + (k === 'asc' ? -2 : 0)} y={lbl.y + (k === 'mc' ? -2 : 0)} textAnchor={k === 'asc' ? 'end' : 'middle'} dominantBaseline={k === 'mc' ? 'auto' : 'central'} fontSize="10" fontWeight="700" fill="#6e1f33">{k === 'asc' ? 'AC' : 'MC'}</text>
            <circle cx={inner.x} cy={inner.y} r="2" fill="#6e1f33" />
          </g>
        );
      })}

      {aspects.map((a, i) => {
        const p = pt(lonOf(a.a), R_ASPECT), q = pt(lonOf(a.b), R_ASPECT);
        return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={ASPECT_COLOR[a.type]} strokeWidth={a.orb < 2 ? 1.2 : .7} strokeOpacity=".75" strokeDasharray={a.type === 'sextile' ? '3 2' : undefined} />;
      })}

      {display.map(({ p, d }) => {
        const tick0 = pt(p.lon, R_SIGN_IN), tick1 = pt(p.lon, R_SIGN_IN - 9);
        const g = pt(d, R_PLANET);
        const deg = pt(d, R_PLANET - 17);
        return (
          <g key={p.id}>
            <line x1={tick0.x} y1={tick0.y} x2={tick1.x} y2={tick1.y} stroke="#6e1f33" strokeWidth="1" />
            <text x={g.x} y={g.y} textAnchor="middle" dominantBaseline="central" fontSize="16" fill={p.id === 'sun' || p.id === 'moon' ? '#6e1f33' : '#3f0f1d'} className="glyph">
              {PLANET_GLYPH[p.id]}<title>{`${es.planets[p.id]} ${Math.floor(p.degree)}° ${es.signs[p.sign]}${p.retrograde ? ' (R)' : ''}`}</title>
            </text>
            <text x={deg.x} y={deg.y} textAnchor="middle" dominantBaseline="central" fontSize="7.5" fill="#76656b">{Math.floor(p.degree)}°{p.retrograde ? 'ʀ' : ''}</text>
          </g>
        );
      })}
    </svg>
  );
}
