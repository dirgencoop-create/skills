/** Landing comercial de MI UNIVERSO. */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useConfig } from '../lib/auth';
import { ChartWheel } from '../components/ChartWheel';
import { MoonIcon } from '../components/MoonIcon';
import { IconBook, IconCalendar, IconCompass, IconHeart, IconMoon, IconSpark } from '../components/Icons';
import { computeNatalChart, moonNow } from '../../shared/astro';
import { interpretChart } from '../../shared/i18n/interpret';
import { es } from '../../shared/i18n/es';

/** Perfil de ejemplo: persona ficticia, carta calculada en vivo con el mismo motor de la app. */
const SAMPLE = { name: 'Lucía', year: 1994, month: 2, day: 14, hour: 8, minute: 20, latitude: -34.6037, longitude: -58.3816, timezone: 'America/Argentina/Buenos_Aires' };

function Stars() {
  const stars = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ x: (i * 137.5) % 100, y: (i * 61.8) % 100, r: (i % 5) * 0.25 + 0.4, o: 0.25 + ((i * 7) % 10) / 14 })), []);
  return (
    <svg className="stars" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r / 6} fill="#f3e3dc" opacity={s.o} />)}
      <path d="M12 22 L20 18 L27 24 L34 20" stroke="#c9a96e" strokeWidth=".08" fill="none" opacity=".6" />
      <path d="M70 70 L76 64 L83 67 L88 60" stroke="#c9a96e" strokeWidth=".08" fill="none" opacity=".6" />
    </svg>
  );
}

export function LandingPage() {
  const cfg = useConfig();
  const { me } = useAuth();
  const sample = useMemo(() => {
    const chart = computeNatalChart(SAMPLE);
    return { chart, interp: interpretChart(chart, SAMPLE.name) };
  }, []);
  const moon = useMemo(() => moonNow(new Date()), []);
  const sun = sample.chart.planets.find((p) => p.id === 'sun')!;
  const smoon = sample.chart.planets.find((p) => p.id === 'moon')!;

  const Cta = ({ label = 'Quiero mi agenda personalizada', variant = 'btn-gold' }: { label?: string; variant?: string }) =>
    cfg?.checkoutUrl
      ? <a className={`btn ${variant}`} href={cfg.checkoutUrl} rel="noopener">{label}</a>
      : <a className={`btn ${variant}`} href="#precio">{label}</a>;

  return (
    <div className="landing">
      <header className="l-hero">
        <Stars />
        <nav className="l-nav" style={{ position: 'relative', zIndex: 1 }}>
          <span className="brand">MI UNIVERSO</span>
          {me?.user ? <Link className="btn btn-ghost btn-small" style={{ color: '#f6e3d9', borderColor: 'rgba(255,255,255,.25)' }} to="/app">Ir a mi agenda</Link>
            : <Link className="btn btn-ghost btn-small" style={{ color: '#f6e3d9', borderColor: 'rgba(255,255,255,.25)' }} to="/ingresar">Ingresar</Link>}
        </nav>
        <div className="l-hero-inner">
          <div>
            <p className="eyebrow">Agenda astrológica personalizada</p>
            <h1>Tus días, tus emociones, <em>tu cielo</em>.</h1>
            <p className="lead">Una agenda creada a partir de tu carta natal para organizar tus días, registrar tus emociones, acompañar tus objetivos y conectar con tus propios ciclos.</p>
            <div style={{ display: 'flex', gap: '.8rem', flexWrap: 'wrap', marginTop: '1.6rem' }}>
              <Cta />
              <a className="btn btn-ghost" href="#como-funciona" style={{ color: '#f6e3d9', borderColor: 'rgba(255,255,255,.3)' }}>Cómo funciona</a>
            </div>
            <p className="small" style={{ color: '#d9b9b6', marginTop: '1rem' }}>Pago único · sin suscripción · desde tu celular</p>
          </div>
          {/* Demostración visual: réplica de la pantalla principal con datos de ejemplo */}
          <div className="phone" aria-label="Vista previa de la app">
            <div className="phone-screen">
              <div className="eyebrow" style={{ fontSize: '.6rem' }}>Lunes</div>
              <h4>Buen día, {SAMPLE.name}</h4>
              <div className="chips" style={{ marginTop: '.4rem' }}>
                <span className="chip" style={{ fontSize: '.7rem' }}>Sol en {es.signs[sun.sign]}</span>
                <span className="chip" style={{ fontSize: '.7rem' }}>Luna en {es.signs[smoon.sign]}</span>
              </div>
              <div className="mini-card" style={{ background: 'var(--bordeaux-deep)', color: '#fff', display: 'flex', gap: 10, alignItems: 'center' }}>
                <MoonIcon angle={moon.angle} size={40} />
                <div><div style={{ fontFamily: 'var(--serif)', fontSize: '1.1rem' }}>{es.phases[moon.phase]}</div><div style={{ opacity: .75, fontSize: '.7rem' }}>Luna en {es.signs[moon.sign]} · hoy</div></div>
              </div>
              <div className="mini-card">
                <strong style={{ fontFamily: 'var(--serif)', fontSize: '1.05rem' }}>Mis 3 prioridades</strong>
                {['Terminar la propuesta', 'Caminar 30 minutos', 'Llamar a mamá'].map((t, i) => (
                  <div key={t} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
                    <span style={{ width: 14, height: 14, borderRadius: '50%', border: '1.5px solid var(--gold)', background: i === 1 ? 'var(--ok)' : 'transparent' }} />
                    <span style={{ textDecoration: i === 1 ? 'line-through' : 'none', opacity: i === 1 ? .6 : 1 }}>{t}</span>
                  </div>
                ))}
              </div>
              <div className="mini-card"><strong style={{ fontFamily: 'var(--serif)', fontSize: '1.05rem' }}>¿Cómo te sentís hoy?</strong>
                <div className="chips" style={{ marginTop: 6 }}><span className="chip on" style={{ fontSize: '.7rem' }}>Inspirada</span><span className="chip" style={{ fontSize: '.7rem' }}>Tranquila</span></div></div>
            </div>
          </div>
        </div>
      </header>

      <section className="l-section">
        <p className="eyebrow center">Por qué MI UNIVERSO</p>
        <h2 className="center">No es otra agenda descargable</h2>
        <p className="center muted" style={{ maxWidth: 640, margin: '0 auto 2rem' }}>Es una experiencia personal, calculada para vos, que te acompaña todos los días.</p>
        <div className="benefits">
          {[
            [<IconSpark key="a" />, 'Tu carta natal, de verdad', 'Calculada con efemérides astronómicas, tu hora y tu lugar de nacimiento, incluyendo zona horaria histórica y horario de verano.'],
            [<IconCalendar key="b" />, 'Organización simple', 'Vista mensual, semanal y diaria. Tres prioridades por día, tareas, eventos y notas que se guardan solas.'],
            [<IconMoon key="c" />, 'Calendario lunar', 'Cada fase con su fecha, hora y signo, más una propuesta para reflexionar.'],
            [<IconHeart key="d" />, 'Registro emocional', 'Un diario guiado para nombrar lo que sentís, lo que querés priorizar y lo que necesitás soltar.'],
            [<IconBook key="e" />, 'Interpretaciones cuidadas', 'Textos originales, claros y sin fatalismos: la astrología como lenguaje para conocerte.'],
            [<IconCompass key="f" />, 'Privada y tuya', 'Tus datos de nacimiento y tu diario se guardan cifrados. Nadie más los ve.'],
          ].map(([ico, t, d]) => (
            <div className="benefit" key={t as string}><div className="ico">{ico}</div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div>
          ))}
        </div>
      </section>

      <section className="l-band" id="como-funciona">
        <div className="l-section">
          <p className="eyebrow center">Cómo funciona</p>
          <h2 className="center" style={{ marginBottom: '2rem' }}>Tres pasos y tu universo está listo</h2>
          <div className="steps">
            <div className="step"><h3>Comprás una sola vez</h3><p className="muted">Pagás con el medio que prefieras. Te llega un mail con el enlace para activar tu agenda.</p></div>
            <div className="step"><h3>Creás tu cuenta</h3><p className="muted">Con el mismo email de la compra. Cargás tu fecha, hora y ciudad de nacimiento.</p></div>
            <div className="step"><h3>Vivís tu agenda</h3><p className="muted">Tu carta, tu calendario lunar, tu diario y tu planificación en un solo lugar. Instalala en tu celular como una app.</p></div>
          </div>
        </div>
      </section>

      <section className="l-section">
        <div className="sample">
          <div className="card" style={{ padding: '1.4rem' }}><ChartWheel chart={sample.chart} /></div>
          <div>
            <p className="eyebrow">Ejemplo de perfil personalizado</p>
            <h2>Así se ve el cielo de {SAMPLE.name}</h2>
            <p className="small muted">Persona ficticia nacida el 14/02/1994 a las 08:20 en Buenos Aires. La carta se calcula en vivo con el mismo motor que usa tu agenda.</p>
            {sample.interp.pillars.map((p) => (<div key={p.key} style={{ marginBottom: '1rem' }}><h3 style={{ fontSize: '1.3rem', marginBottom: '.2rem' }}>{p.title}</h3><p className="muted" style={{ margin: 0 }}>{p.text}</p></div>))}
          </div>
        </div>
      </section>

      <section className="l-band" id="precio">
        <div className="l-section">
          <div className="price-card">
            <p className="eyebrow">Tu agenda personalizada</p>
            <h2 style={{ marginBottom: 0 }}>MI UNIVERSO</h2>
            <div className="price">{cfg?.priceLabel ?? 'USD 9,90'}</div>
            <p className="small muted">Pago único. Sin suscripción. Precio de lanzamiento.</p>
            <ul className="includes">
              <li>Carta natal completa: Sol, Luna, Ascendente, planetas, casas y aspectos</li>
              <li>Perfil astrológico con interpretaciones originales</li>
              <li>Agenda mensual, semanal y diaria con tareas, eventos y notas</li>
              <li>Tres prioridades por día y resumen semanal</li>
              <li>Calendario lunar con signo y reflexiones de cada fase</li>
              <li>Diario íntimo con registro emocional</li>
              <li>Acceso desde celular y computadora, con tus datos cifrados</li>
            </ul>
            {cfg?.checkoutUrl
              ? <a className="btn btn-gold btn-block" href={cfg.checkoutUrl} rel="noopener">Comprar ahora</a>
              : <div className="notice">La compra en línea se habilita al configurar el enlace de pago{import.meta.env.DEV ? ' (variable CHECKOUT_URL)' : ''}.</div>}
            <p className="small muted" style={{ marginTop: '1rem' }}>¿Ya compraste? <Link to="/registro">Activá tu agenda</Link> · <Link to="/ingresar">Ingresar</Link></p>
          </div>
        </div>
      </section>

      <section className="l-section faq" style={{ maxWidth: 780 }}>
        <p className="eyebrow center">Preguntas frecuentes</p>
        <h2 className="center">Lo que suelen preguntarnos</h2>
        {[
          ['¿Necesito saber mi hora de nacimiento?', 'Es ideal para calcular el Ascendente y las casas. Si no la sabés, igual obtenés tu Sol, tus planetas y aspectos; te indicamos con claridad qué no se puede calcular y podés agregar la hora más adelante.'],
          ['¿Cómo se calcula mi carta?', 'Con efemérides astronómicas de alta precisión, las coordenadas de tu ciudad y la zona horaria vigente en tu fecha de nacimiento (incluido el horario de verano histórico). Nunca usamos posiciones inventadas.'],
          ['¿Es una suscripción?', 'No. Pagás una sola vez y tu agenda queda asociada a tu cuenta.'],
          ['¿Cómo accedo después de pagar?', 'Te llega un mail con el enlace. Creás tu cuenta con el mismo email de la compra y tu agenda se activa sola.'],
          ['¿Se puede usar en el celular?', 'Sí, está pensada primero para el celular. Funciona en el navegador y en computadora.'],
          ['¿Mis datos están seguros?', 'Tus datos de nacimiento, tu diario, tareas y notas se guardan cifrados. No compartimos tu información y podés eliminar tu cuenta cuando quieras.'],
          ['¿La astrología predice el futuro?', 'No lo planteamos así. Usamos la astrología como un lenguaje simbólico para la reflexión y el autoconocimiento. No reemplaza ningún consejo profesional.'],
        ].map(([q, a]) => (<details key={q}><summary>{q}</summary><p>{a}</p></details>))}
        <div className="center" style={{ marginTop: '2.4rem' }}><Cta label="Crear mi universo" variant="btn-primary" /></div>
      </section>

      <footer className="l-footer">
        <div className="inner">
          <div className="brand" style={{ color: '#f6e3d9' }}>MI UNIVERSO</div>
          <p style={{ marginTop: '.8rem' }}>{es.disclaimer}</p>
          <p className="small">Datos geográficos: GeoNames (CC BY 4.0). Efemérides: astronomy-engine (MIT).</p>
        </div>
      </footer>
    </div>
  );
}
