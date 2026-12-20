/** Panel principal: saludo, luna, tres prioridades, semana, próximos eventos y diario. */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, type Item } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useItems } from '../lib/useItems';
import { addDays, fmtDayShort, fmtLong, fmtShortDate, greeting, startOfWeek, toKey, todayKey } from '../lib/dates';
import { MoonIcon } from '../components/MoonIcon';
import { TaskRow, ItemModal, type ItemDraft } from '../components/TaskList';
import type { MoonNowResponse, Profile } from '../lib/types';
import { es } from '../../shared/i18n/es';
import { fmtDateTime } from '../lib/dates';

export function DashboardPage() {
  const { me } = useAuth();
  const today = todayKey();
  const weekStart = startOfWeek(new Date());
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const { items, create, update, error, setError } = useItems(toKey(week[0]), toKey(week[6]));
  const [moon, setMoon] = useState<MoonNowResponse | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [upcoming, setUpcoming] = useState<Item[]>([]);
  const [journalToday, setJournalToday] = useState<boolean | null>(null);
  const [newPriority, setNewPriority] = useState('');
  const [modal, setModal] = useState(false);

  useEffect(() => {
    api.get<MoonNowResponse>('/lunar/now').then(setMoon).catch(() => undefined);
    api.get<{ profile: Profile | null }>('/profile').then((r) => setProfile(r.profile)).catch(() => undefined);
    api.get<{ entry: unknown }>(`/journal/${today}`).then((r) => setJournalToday(!!r.entry)).catch(() => setJournalToday(false));
  }, [today]);
  useEffect(() => {
    api.get<{ items: Item[] }>(`/planner/upcoming?from=${today}`).then((r) => setUpcoming(r.items)).catch(() => undefined);
  }, [today, items]);

  const priorities = useMemo(() => (items ?? []).filter((i) => i.date === today && i.priority), [items, today]);
  const tasksWeek = (items ?? []).filter((i) => i.kind === 'task');
  const doneWeek = tasksWeek.filter((i) => i.done).length;
  const pendingToday = (items ?? []).filter((i) => i.date === today && i.kind === 'task' && !i.done && !i.priority);

  const addPriority = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPriority.trim()) return;
    try { await create({ kind: 'task', title: newPriority.trim(), notes: '', date: today, time: null, priority: true, reminder: false }); setNewPriority(''); }
    catch (err) { setError((err as ApiError).message); }
  };
  const saveNew = async (d: ItemDraft) => {
    try { await create(d); setModal(false); } catch (err) { setError((err as ApiError).message); }
  };

  const sun = profile?.chart.planets.find((p) => p.id === 'sun');
  const moonN = profile?.chart.planets.find((p) => p.id === 'moon');
  const name = profile?.birth.name ?? me?.user?.name ?? '';

  return (
    <div className="page fade-in">
      <section className="hero-greet">
        <p className="eyebrow" style={{ textTransform: 'none', letterSpacing: '.08em' }}>{fmtLong(new Date())}</p>
        <h1>{greeting()}, {name}</h1>
        {profile && (
          <div className="astro-chips">
            {sun && <Link to="/app/perfil" className="chip">☉︎ Sol en {es.signs[sun.sign]}</Link>}
            {moonN && !moonN.possibleSigns && <Link to="/app/perfil" className="chip">☽︎ Luna en {es.signs[moonN.sign]}</Link>}
            {profile.chart.angles && <Link to="/app/perfil" className="chip">AC {es.signs[profile.chart.angles.ascSign]}</Link>}
          </div>
        )}
      </section>

      {error && <div className="error" role="alert">{error}</div>}

      <div className="grid-2">
        <div>
          <div className="card card-dark">
            {moon ? (
              <div className="moon-row">
                <MoonIcon angle={moon.moon.angle} size={76} label={es.phases[moon.moon.phase]} />
                <div>
                  <div className="eyebrow" style={{ color: 'var(--gold-soft)' }}>La Luna hoy</div>
                  <h3 style={{ margin: '.1rem 0' }}>{es.phases[moon.moon.phase]} en {es.signs[moon.moon.sign]}</h3>
                  <div className="small muted">{Math.round(moon.moon.illumination * 100)}% iluminada · Próxima: {es.quarters[moon.moon.next.quarter].toLowerCase()} el {fmtDateTime(moon.moon.next.time)}</div>
                </div>
              </div>
            ) : <div className="muted">Calculando la Luna…</div>}
            {moon && <p className="small" style={{ margin: '.9rem 0 0', color: '#ecd3cf' }}>{moon.nextReflection.theme}: {moon.nextReflection.prompts[0]} <Link to="/app/luna" style={{ color: 'var(--gold-soft)' }}>Ver calendario lunar</Link></p>}
          </div>

          <div className="card">
            <div className="card-title"><h3>Mis 3 prioridades de hoy</h3><span className="small muted">{priorities.filter((p) => p.done).length}/{priorities.length}</span></div>
            {items === null ? <div className="empty">Cargando…</div> : priorities.length === 0 && <div className="empty">¿Qué es lo más importante para vos hoy?</div>}
            {priorities.map((p) => <TaskRow key={p.id} item={p} onToggle={(i) => update(i.id, { done: !i.done }).catch(() => undefined)} />)}
            {priorities.length < 3 && (
              <form className="add-row" onSubmit={addPriority}>
                <input type="text" placeholder="Agregar prioridad…" value={newPriority} onChange={(e) => setNewPriority(e.target.value)} maxLength={200} aria-label="Nueva prioridad" />
                <button className="btn btn-primary btn-small" type="submit">Sumar</button>
              </form>
            )}
            {pendingToday.length > 0 && (
              <>
                <h4 style={{ fontFamily: 'var(--sans)', fontSize: '.85rem', color: 'var(--muted)', marginTop: '1rem' }}>También para hoy</h4>
                {pendingToday.map((p) => <TaskRow key={p.id} item={p} onToggle={(i) => update(i.id, { done: !i.done }).catch(() => undefined)} />)}
              </>
            )}
          </div>
        </div>

        <div>
          <div className="card">
            <div className="card-title"><h3>Mi semana</h3><Link to="/app/agenda" className="small">Ver agenda</Link></div>
            <div className="week-strip">
              {week.map((d) => {
                const k = toKey(d);
                const dayItems = (items ?? []).filter((i) => i.date === k);
                return (
                  <Link key={k} to={`/app/agenda?view=day&date=${k}`} className={`week-day ${k === today ? 'today' : ''}`}>
                    {fmtDayShort(d)}<strong>{d.getDate()}</strong>
                    <span className="dots">{dayItems.slice(0, 3).map((i) => <i key={i.id} className={`dot ${i.done ? 'done' : ''}`} />)}</span>
                  </Link>
                );
              })}
            </div>
            <div style={{ marginTop: '1rem' }}>
              <div className="small" style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tareas completadas</span><span className="muted">{doneWeek} de {tasksWeek.length}</span></div>
              <div className="progress" style={{ marginTop: '.35rem' }}><i style={{ width: `${tasksWeek.length ? (doneWeek / tasksWeek.length) * 100 : 0}%` }} /></div>
            </div>
          </div>

          <div className="card">
            <div className="card-title"><h3>Próximos eventos</h3><button className="btn btn-ghost btn-small" onClick={() => setModal(true)}>+ Agregar</button></div>
            {upcoming.length === 0 ? <div className="empty">No hay eventos ni recordatorios próximos.</div> : upcoming.map((u) => (
              <div key={u.id} className="task"><div className="task-body"><div className="task-title">{u.title}</div>
                <div className="task-meta"><span>{u.date === today ? 'Hoy' : fmtShortDate(u.date!)}</span>{u.time && <span>{u.time} h</span>}{u.kind === 'event' ? <span className="badge violet">Evento</span> : <span className="badge">Recordatorio</span>}</div></div></div>
            ))}
          </div>

          <Link to="/app/diario" className="card" style={{ display: 'block', textDecoration: 'none', background: 'linear-gradient(135deg, #f6e8e4, #efe5d8)' }}>
            <div className="eyebrow">Mi diario</div>
            <h3 style={{ margin: '.2rem 0' }}>{journalToday ? 'Seguí escribiendo tu día' : '¿Cómo te sentís hoy?'}</h3>
            <p className="small muted" style={{ margin: 0 }}>{journalToday ? 'Ya empezaste la entrada de hoy.' : 'Un minuto para registrar tus emociones y lo que querés priorizar.'}</p>
          </Link>
        </div>
      </div>

      {modal && <ItemModal initial={{ kind: 'event', title: '', notes: '', date: today, time: null, priority: false, reminder: true }} onSave={saveNew} onClose={() => setModal(false)} error={error} />}
    </div>
  );
}
