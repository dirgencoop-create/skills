/** Mi perfil astrológico: carta circular, pilares, balance, planetas, casas y aspectos. */
import { Fragment, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Profile } from '../lib/types';
import { ChartWheel } from '../components/ChartWheel';
import { PLANET_GLYPH, SIGN_GLYPH, formatDegree, formatOffset, signOf, type ElementId, type ModalityId } from '../../shared/astro';
import { es } from '../../shared/i18n/es';

export function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.get<{ profile: Profile | null }>('/profile').then((r) => setProfile(r.profile)).catch((e) => setError((e as ApiError).message));
  }, []);
  if (error) return <div className="page"><div className="error">{error}</div></div>;
  if (profile === undefined) return <div className="loading">Leyendo tu cielo…</div>;
  if (!profile) return <div className="page"><p>Todavía no cargaste tus datos. <Link to="/app/bienvenida">Cargarlos ahora</Link></p></div>;

  const { chart, interpretation: I, birth } = profile;
  const b = chart.balance;
  const maxEl = Math.max(...Object.values(b.elements), 1);
  const maxMod = Math.max(...Object.values(b.modalities), 1);
  const sun = chart.planets.find((p) => p.id === 'sun')!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;

  return (
    <div className="page fade-in">
      <div className="page-head">
        <p className="eyebrow">Mi perfil astrológico</p>
        <h1>El cielo de {birth.name}</h1>
        <p className="muted small">
          {new Date(birth.date + 'T12:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}
          {birth.time ? ` · ${birth.time} h` : ' · hora desconocida'} · {birth.place.name}{birth.place.region ? `, ${birth.place.region}` : ''}, {birth.place.countryName}
        </p>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="wheel-wrap"><ChartWheel chart={chart} /></div>
          <p className="small muted center" style={{ marginTop: '.6rem' }}>
            Líneas: <span style={{ color: '#5b3a6e' }}>trígono</span> · <span style={{ color: '#b8955a' }}>sextil</span> · <span style={{ color: '#8a3448' }}>cuadratura / oposición</span>
          </p>
        </div>
        <div>
          <div className="pillars">
            <div className="pillar"><div className="eyebrow">Sol</div><div className="big"><span className="glyph">{SIGN_GLYPH[sun.sign]}</span>{es.signs[sun.sign]}</div><div className="small muted">{formatDegree(sun.lon)}{sun.house ? ` · casa ${sun.house}` : ''}</div></div>
            <div className="pillar"><div className="eyebrow">Luna</div>
              <div className="big">{moon.possibleSigns ? `${es.signs[moon.possibleSigns[0]]} / ${es.signs[moon.possibleSigns[1]]}` : <><span className="glyph">{SIGN_GLYPH[moon.sign]}</span>{es.signs[moon.sign]}</>}</div>
              <div className="small muted">{moon.possibleSigns ? 'según la hora' : formatDegree(moon.lon)}{moon.house ? ` · casa ${moon.house}` : ''}</div></div>
            <div className="pillar"><div className="eyebrow">Ascendente</div>
              {chart.angles
                ? <><div className="big"><span className="glyph">{SIGN_GLYPH[chart.angles.ascSign]}</span>{es.signs[chart.angles.ascSign]}</div><div className="small muted">{formatDegree(chart.angles.asc)}</div></>
                : <div className="small muted" style={{ marginTop: '.4rem' }}>Requiere hora exacta de nacimiento. <Link to="/app/perfil/editar">Agregar hora</Link></div>}
            </div>
          </div>
          <div className="card" style={{ marginTop: '1rem' }}>
            <h3>Tu esencia</h3>
            <p>{I.summary}</p>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3>Sol, Luna y Ascendente</h3>
        {I.pillars.map((p) => (<div key={p.key}><h4 style={{ fontSize: '1.2rem', marginTop: '.8rem' }}>{p.title}</h4><p>{p.text}</p></div>))}
      </div>

      <div className="grid-2" style={{ marginTop: '1rem' }}>
        <div className="card bars">
          <h3>Elementos</h3>
          {(Object.keys(b.elements) as ElementId[]).map((k) => (
            <div className="bar" key={k}><span>{es.elements[k]}</span><div className="progress"><i style={{ width: `${(b.elements[k] / maxEl) * 100}%` }} /></div><span className="small muted">{b.elements[k]}</span></div>
          ))}
          <p className="small" style={{ marginTop: '.6rem' }}>{es.elementText[b.dominantElement]}</p>
        </div>
        <div className="card bars">
          <h3>Modalidades</h3>
          {(Object.keys(b.modalities) as ModalityId[]).map((k) => (
            <div className="bar" key={k}><span>{es.modalities[k]}</span><div className="progress"><i style={{ width: `${(b.modalities[k] / maxMod) * 100}%` }} /></div><span className="small muted">{b.modalities[k]}</span></div>
          ))}
          <p className="small" style={{ marginTop: '.6rem' }}>{es.modalityText[b.dominantModality]}</p>
          <p className="small muted">Ponderación: Sol, Luna y Ascendente 3 puntos; Mercurio a Saturno 1 punto.</p>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3>Tus planetas</h3>
        {I.planets.map((p) => {
          const pos = chart.planets.find((x) => x.id === p.key)!;
          return (
            <details className="planet-row" key={p.key}>
              <summary>
                <span className="pg glyph">{PLANET_GLYPH[pos.id]}</span>
                <span style={{ flex: 1 }}><strong>{p.title}</strong><br /><span className="small muted">{formatDegree(pos.lon)}{pos.house ? ` · casa ${pos.house}` : ''}{pos.retrograde ? ' · retrógrado' : ''}</span></span>
                <span className="muted" aria-hidden>+</span>
              </summary>
              <p>{p.text}</p>
            </details>
          );
        })}
      </div>

      <div className="grid-2" style={{ marginTop: '1rem' }}>
        <div className="card">
          <h3>Casas</h3>
          {chart.houses ? (
            <>
              <p className="small muted">Sistema {chart.houses.system === 'placidus' ? 'Placidus' : 'Casas Iguales'}.</p>
              <dl className="kv">
                {chart.houses.cusps.map((c, i) => (
                  <Fragment key={i}><dt>Casa {i + 1}</dt><dd><span className="glyph">{SIGN_GLYPH[signOf(c)]}</span> {formatDegree(c)} {es.signs[signOf(c)]} · <span className="muted">{es.houseMeaning[i]}</span></dd></Fragment>
                ))}
              </dl>
            </>
          ) : <p className="muted">Las casas dependen de la hora exacta de nacimiento, por eso no las calculamos. <Link to="/app/perfil/editar">Agregar hora</Link></p>}
        </div>
        <div className="card">
          <h3>Aspectos principales</h3>
          {I.aspects.length ? I.aspects.map((a) => (<div key={a.key} style={{ marginBottom: '.7rem' }}><strong>{a.title}</strong><div className="small muted">{a.text}</div></div>)) : <p className="muted">No hay aspectos mayores dentro de los orbes usados.</p>}
          {chart.unavailable.includes('moon-aspects') && <p className="small muted">Sin hora exacta, omitimos los aspectos de la Luna porque su posición varía unos 13° durante el día.</p>}
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3>Datos técnicos del cálculo</h3>
        <dl className="kv small">
          <dt>Hora usada</dt><dd>{chart.timeKnown ? birth.time : 'Mediodía local (hora desconocida)'}</dd>
          <dt>Zona horaria</dt><dd>{chart.timezone} · {formatOffset(chart.offsetMinutes)}{chart.isDst ? ' (horario de verano)' : ''}</dd>
          <dt>UTC</dt><dd>{new Date(chart.utc).toISOString().replace('T', ' ').slice(0, 16)} UTC</dd>
          <dt>Coordenadas</dt><dd>{birth.place.latitude.toFixed(4)}, {birth.place.longitude.toFixed(4)}</dd>
          <dt>Zodíaco</dt><dd>Tropical · efemérides astronomy-engine (VSOP87)</dd>
          {chart.unavailable.length > 0 && (<><dt>No calculado</dt><dd>{chart.unavailable.map((u) => es.unavailable[u]).join(', ')}</dd></>)}
        </dl>
        {chart.warnings.map((w) => <div className="notice" key={w} style={{ marginTop: '.8rem' }}>{es.warnings[w]}</div>)}
        <Link className="btn btn-ghost btn-small" to="/app/perfil/editar" style={{ marginTop: '.8rem' }}>Editar datos de nacimiento</Link>
      </div>

      <AccountCard />
      <p className="small muted center" style={{ marginTop: '1.5rem' }}>{I.disclaimer}</p>
    </div>
  );
}

function AccountCard() {
  const { me, logout } = useAuth();
  const nav = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const del = async () => {
    try { await api.del('/auth/account', { password }); await logout(); nav('/'); }
    catch (e) { setError((e as ApiError).message); }
  };
  return (
    <div className="card" style={{ marginTop: '1rem' }}>
      <h3>Mi cuenta</h3>
      <p className="small muted">{me?.user?.email}</p>
      <button className="btn btn-ghost btn-small" onClick={() => logout().then(() => nav('/'))}>Cerrar sesión</button>{' '}
      <button className="btn btn-ghost btn-small" style={{ color: 'var(--danger)' }} onClick={() => setConfirming((v) => !v)}>Eliminar mi cuenta</button>
      {confirming && (
        <div style={{ marginTop: '1rem' }}>
          <p className="small">Se borrarán de forma permanente tu perfil, carta, agenda y diario. Escribí tu contraseña para confirmar.</p>
          {error && <div className="error">{error}</div>}
          <div className="add-row">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña" autoComplete="current-password" />
            <button className="btn btn-primary btn-small" style={{ background: 'var(--danger)' }} onClick={del} disabled={!password}>Eliminar</button>
          </div>
        </div>
      )}
    </div>
  );
}
