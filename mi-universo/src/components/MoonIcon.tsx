/** Dibujo de la fase lunar a partir de la elongación Sol-Luna (0 = nueva, 180 = llena). */
import { isSouthernHemisphere } from '../lib/dates';

export function MoonIcon({ angle, size = 56, southern = isSouthernHemisphere(), label }: { angle: number; size?: number; southern?: boolean; label?: string }) {
  const r = 20;
  const p = ((angle % 360) + 360) % 360;
  const rx = Math.abs(Math.cos((p * Math.PI) / 180)) * r;
  let d: string;
  if (p < 180) {
    const sweep = p < 90 ? 0 : 1;
    d = `M0,${-r} A${r},${r} 0 0 1 0,${r} A${rx},${r} 0 0 ${sweep} 0,${-r} Z`;
  } else {
    const sweep = p > 270 ? 1 : 0;
    d = `M0,${-r} A${r},${r} 0 0 0 0,${r} A${rx},${r} 0 0 ${sweep} 0,${-r} Z`;
  }
  return (
    <svg width={size} height={size} viewBox="-24 -24 48 48" role="img" aria-label={label ?? 'Fase lunar'}>
      <defs>
        <radialGradient id="moonlit" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff8ef" />
          <stop offset="100%" stopColor="#e9d3c2" />
        </radialGradient>
      </defs>
      <circle r={r} fill="#3f0f1d" opacity="0.9" />
      <g transform={southern ? 'scale(-1,1)' : undefined}>
        <path d={d} fill="url(#moonlit)" />
      </g>
      <circle r={r} fill="none" stroke="#c9a96e" strokeOpacity=".5" strokeWidth=".6" />
    </svg>
  );
}

/** Ángulo representativo de cada fase principal (para iconos de calendario). */
export const QUARTER_ANGLE: Record<string, number> = { new: 0, 'first-quarter': 90, full: 180, 'last-quarter': 270 };
