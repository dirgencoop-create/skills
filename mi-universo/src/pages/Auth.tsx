import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { refresh } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') await api.post('/auth/register', { name, email, password });
      else await api.post('/auth/login', { email, password });
      await refresh();
      nav('/app', { replace: true });
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setBusy(false); }
  };

  return (
    <main className="auth">
      <div className="card fade-in">
        <p className="eyebrow center">MI UNIVERSO</p>
        <h1>{mode === 'register' ? 'Creá tu cuenta' : 'Bienvenida de nuevo'}</h1>
        {mode === 'register' && (
          <p className="muted small center">Usá <strong>el mismo email con el que hiciste tu compra</strong>: así activamos tu agenda automáticamente.</p>
        )}
        {error && <div className="error" role="alert">{error}</div>}
        <form onSubmit={submit} noValidate={false}>
          {mode === 'register' && (
            <label className="field"><span>Nombre o apodo</span>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="given-name" /></label>
          )}
          <label className="field"><span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
          <label className="field"><span>Contraseña</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === 'register' ? 8 : 1}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
            {mode === 'register' && <small className="muted">Mínimo 8 caracteres.</small>}
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Un momento…' : mode === 'register' ? 'Crear mi cuenta' : 'Ingresar'}</button>
        </form>
        <p className="small center" style={{ marginTop: '1.2rem' }}>
          {mode === 'register' ? <>¿Ya tenés cuenta? <Link to="/ingresar">Ingresá</Link></> : <>¿Primera vez? <Link to="/registro">Creá tu cuenta</Link></>}
        </p>
        <p className="small center"><Link to="/">Volver al inicio</Link></p>
      </div>
    </main>
  );
}
