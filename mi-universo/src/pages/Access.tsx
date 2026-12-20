/** Pantalla para cuentas sin compra asociada. */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useConfig } from '../lib/auth';

export function AccessPage() {
  const { me, refresh, logout } = useAuth();
  const cfg = useConfig();
  const nav = useNavigate();
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const recheck = async () => {
    setChecking(true);
    const m = await refresh();
    setChecking(false);
    if (m.hasAccess) nav('/app', { replace: true });
    else setMsg('Todavía no encontramos una compra con este email. Si acabás de pagar, puede demorar unos minutos.');
  };

  return (
    <main className="auth">
      <div className="card fade-in">
        <p className="eyebrow center">Tu agenda te espera</p>
        <h1>Activá MI UNIVERSO</h1>
        <p className="muted center">Iniciaste sesión como <strong>{me?.user?.email}</strong>, pero no encontramos una compra asociada a ese email.</p>
        {msg && <div className="notice">{msg}</div>}
        {cfg?.checkoutUrl ? (
          <a className="btn btn-gold btn-block" href={cfg.checkoutUrl} rel="noopener">Comprar mi agenda · {cfg.priceLabel}</a>
        ) : (
          <div className="notice">La compra en línea todavía no está habilitada.</div>
        )}
        <button className="btn btn-ghost btn-block" style={{ marginTop: '.7rem' }} onClick={recheck} disabled={checking}>
          {checking ? 'Verificando…' : 'Ya compré: verificar de nuevo'}
        </button>
        <p className="small muted" style={{ marginTop: '1rem' }}>
          ¿Compraste con otro email? Cerrá sesión y creá tu cuenta con ese email. Si el problema sigue, respondé el mail de tu compra y te ayudamos.
        </p>
        <button className="btn btn-ghost btn-small" onClick={() => logout().then(() => nav('/'))}>Cerrar sesión</button>
      </div>
    </main>
  );
}
