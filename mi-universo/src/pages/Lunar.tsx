/** Calendario lunar: fases del mes con su signo y una propuesta de reflexión. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { fmtDateTime, fmtMonth, toKey } from '../lib/dates';
import { MoonIcon, QUARTER_ANGLE } from '../components/MoonIcon';
import { IconChevron } from '../components/Icons';
import type { LunarEventWithReflection, MoonNowResponse } from '../lib/types';
import { es } from '../../shared/i18n/es';

export function LunarPage() {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [events, setEvents] = useState<LunarEventWithReflection[] | null>(null);
  const [now, setNow] = useState<MoonNowResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.get<MoonNowResponse>('/lunar/now').then(setNow).catch(() => undefined); }, []);
  useEffect(() => {
    setEvents(null);
    const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    api.get<{ events: LunarEventWithReflection[] }>(`/lunar?from=${month.toISOString()}&to=${end.toISOString()}`)
      .then((r) => setEvents(r.events)).catch((e) => setError((e as ApiError).message));
  }, [month]);

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <div className="page fade-in">
      <div className="page-head">
        <p className="eyebrow">Mi calendario lunar</p>
        <h1>Los ciclos de la Luna</h1>
        <p className="muted">Fechas y horas calculadas astronómicamente, en tu zona horaria. Las lecturas son simbólicas: una invitación a pausar y reflexionar, no una regla sobre lo que va a pasar.</p>
      </div>

      {now && (
        <div className="card card-dark moon-row">
          <MoonIcon angle={now.moon.angle} size={96} label={es.phases[now.moon.phase]} />
          <div>
            <div className="eyebrow" style={{ color: 'var(--gold-soft)' }}>Ahora</div>
            <h2 style={{ margin: '.1rem 0', fontSize: '1.9rem' }}>{es.phases[now.moon.phase]}</h2>
            <div className="muted">Luna en {es.signs[now.moon.sign]} · {Math.round(now.moon.illumination * 100)}% iluminada</div>
          </div>
        </div>
      )}

      <div className="cal-nav">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Mes anterior"><IconChevron dir="left" /></button>
        <h2>{fmtMonth(month)}</h2>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Mes siguiente"><IconChevron /></button>
      </div>
      {error && <div className="error">{error}</div>}
      {events === null && !error && <div className="empty">Calculando fases…</div>}

      {events?.map((e) => (
        <article className="card phase-card" key={e.time}>
          <MoonIcon angle={QUARTER_ANGLE[e.quarter]} size={64} label={es.quarters[e.quarter]} />
          <div style={{ flex: 1 }}>
            <div className="eyebrow">{e.reflection.theme}</div>
            <h3 style={{ margin: '.15rem 0' }}>{es.quarters[e.quarter]} en {es.signs[e.moonSign]}</h3>
            <div className="small muted cap">{fmtDateTime(e.time)}</div>
            <p style={{ marginTop: '.6rem' }}>{e.reflection.text}</p>
            {e.reflection.prompts.map((p) => <span className="prompt" key={p}>{p}</span>)}
            <Link className="btn btn-ghost btn-small" style={{ marginTop: '.6rem' }}
              to={`/app/diario?date=${toKey(new Date(e.time))}&prompt=${encodeURIComponent(e.reflection.prompts[0])}`}>Escribir en mi diario</Link>
          </div>
        </article>
      ))}
      <p className="small muted center" style={{ marginTop: '1.5rem' }}>{es.disclaimer}</p>
    </div>
  );
}
