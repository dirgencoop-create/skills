/** Formulario de datos de nacimiento (alta y edición). */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Place, Profile } from '../lib/types';

export function OnboardingPage({ editing = false }: { editing?: boolean }) {
  const { me, refresh } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState(me?.user?.name ?? '');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [unknownTime, setUnknownTime] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const searchSeq = useRef(0);

  useEffect(() => {
    if (!editing) return;
    api.get<{ profile: Profile | null }>('/profile').then(({ profile }) => {
      if (!profile) return;
      setName(profile.birth.name);
      setDate(profile.birth.date);
      setTime(profile.birth.time ?? '');
      setUnknownTime(profile.birth.time === null);
      setPlace(profile.birth.place);
    }).catch(() => undefined);
  }, [editing]);

  useEffect(() => {
    if (place || query.trim().length < 2) { setResults([]); return; }
    const seq = ++searchSeq.current;
    const id = setTimeout(() => {
      api.get<{ places: Place[] }>(`/profile/places?q=${encodeURIComponent(query)}`)
        .then((r) => { if (seq === searchSeq.current) setResults(r.places); })
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(id);
  }, [query, place]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!place) return setError('Elegí tu ciudad de nacimiento de la lista.');
    if (!unknownTime && !time) return setError('Indicá tu hora de nacimiento o marcá que no la sabés.');
    setBusy(true);
    try {
      await api.put('/profile', { name, date, time: unknownTime ? null : time, placeId: place.id });
      await refresh();
      nav('/app/perfil', { replace: true });
    } catch (err) { setError((err as ApiError).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="page fade-in" style={{ maxWidth: 560 }}>
      <div className="page-head">
        <p className="eyebrow">{editing ? 'Datos de nacimiento' : 'Primer paso'}</p>
        <h1>{editing ? 'Editar mis datos' : 'Contanos cuándo y dónde naciste'}</h1>
        <p className="muted">Con estos datos calculamos tu carta natal con efemérides astronómicas. Se guardan cifrados y sólo vos podés verlos.</p>
      </div>
      <form className="card" onSubmit={submit}>
        {error && <div className="error" role="alert">{error}</div>}
        <label className="field"><span>Nombre o apodo</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} /></label>
        <label className="field"><span>Fecha de nacimiento</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required min="1800-01-01" max={new Date().toISOString().slice(0, 10)} /></label>
        <label className="field"><span>Hora exacta de nacimiento</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={unknownTime} required={!unknownTime} />
          <small className="muted">Tal como figura en tu partida de nacimiento (hora local de ese lugar).</small>
        </label>
        <label className="check" style={{ marginBottom: '1rem' }}>
          <input type="checkbox" checked={unknownTime} onChange={(e) => setUnknownTime(e.target.checked)} />
          No sé mi hora de nacimiento
        </label>
        {unknownTime && (
          <div className="notice">Sin la hora exacta no se pueden calcular el Ascendente, el Medio Cielo ni las casas. Igual vas a ver tu Sol, tus planetas y sus aspectos; si la Luna cambió de signo ese día, te mostramos las dos opciones. Podés agregar la hora más adelante.</div>
        )}
        <div className="field" style={{ position: 'relative' }}>
          <label htmlFor="city" style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: 'var(--muted)', marginBottom: '.35rem' }}>Ciudad de nacimiento</label>
          {place ? (
            <div className="chip" style={{ padding: '.6rem .9rem', fontSize: '.95rem', display: 'flex', justifyContent: 'space-between', width: '100%' }}>
              <span>{place.name}{place.region ? `, ${place.region}` : ''}, {place.countryName}</span>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => { setPlace(null); setQuery(''); }}>Cambiar</button>
            </div>
          ) : (
            <>
              <input id="city" type="search" placeholder="Escribí tu ciudad…" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off"
                role="combobox" aria-expanded={results.length > 0} aria-controls="city-list" />
              {results.length > 0 && (
                <ul id="city-list" role="listbox" className="card" style={{ position: 'absolute', zIndex: 5, left: 0, right: 0, marginTop: 4, padding: 4, listStyle: 'none', maxHeight: 280, overflow: 'auto' }}>
                  {results.map((p) => (
                    <li key={p.id} role="option" aria-selected="false">
                      <button type="button" onClick={() => { setPlace(p); setResults([]); }}
                        style={{ width: '100%', textAlign: 'left', padding: '.6rem .7rem', border: 'none', background: 'transparent', borderRadius: 10, cursor: 'pointer', font: 'inherit' }}>
                        <strong>{p.name}</strong>{p.region ? `, ${p.region}` : ''} · <span className="muted">{p.countryName}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <small className="muted">Si tu localidad no aparece, elegí la ciudad más cercana (la diferencia horaria es mínima).</small>
            </>
          )}
          {place && <small className="muted">Coordenadas {place.latitude.toFixed(2)}, {place.longitude.toFixed(2)} · Zona horaria {place.timezone}</small>}
        </div>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Calculando tu carta…' : editing ? 'Guardar y recalcular' : 'Calcular mi carta natal'}</button>
      </form>
    </div>
  );
}
