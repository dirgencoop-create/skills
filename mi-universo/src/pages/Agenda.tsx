/** Mi agenda: vistas mensual, semanal y diaria; tareas, eventos, prioridades y notas. */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError, type Item } from '../lib/api';
import { useItems } from '../lib/useItems';
import { useAutosave, saveLabel } from '../lib/useAutosave';
import { DOW, addDays, endOfMonth, fmtLong, fmtMonth, fromKey, startOfMonth, startOfWeek, toKey, todayKey } from '../lib/dates';
import { TaskRow, ItemModal, type ItemDraft } from '../components/TaskList';
import { IconChevron, IconPlus } from '../components/Icons';
import { MoonIcon, QUARTER_ANGLE } from '../components/MoonIcon';
import type { LunarEventWithReflection } from '../lib/types';
import { es } from '../../shared/i18n/es';

type View = 'month' | 'week' | 'day';

export function AgendaPage() {
  const [params, setParams] = useSearchParams();
  const view = (params.get('view') as View) || 'week';
  const selected = params.get('date') || todayKey();
  const sel = fromKey(selected);
  const setView = (v: View) => setParams({ view: v, date: selected });
  const setDate = (k: string, v: View = view) => setParams({ view: v, date: k });

  const range = useMemo(() => {
    if (view === 'month') { const s = startOfWeek(startOfMonth(sel)); return [s, addDays(startOfWeek(endOfMonth(sel)), 6)]; }
    if (view === 'week') { const s = startOfWeek(sel); return [s, addDays(s, 6)]; }
    return [sel, sel];
  }, [view, selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const from = toKey(range[0]);
  const to = toKey(range[1]);
  const { items, create, update, remove, error, setError } = useItems(from, to);
  const [moonEvents, setMoonEvents] = useState<LunarEventWithReflection[]>([]);
  const [modal, setModal] = useState<(ItemDraft & { id?: string }) | null>(null);

  useEffect(() => {
    api.get<{ events: LunarEventWithReflection[] }>(`/lunar?from=${range[0].toISOString()}&to=${addDays(range[1], 1).toISOString()}`)
      .then((r) => setMoonEvents(r.events)).catch(() => setMoonEvents([]));
  }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  const moonOn = (k: string) => moonEvents.find((e) => toKey(new Date(e.time)) === k);
  const byDay = (k: string) => (items ?? []).filter((i) => i.date === k);

  const shift = (dir: number) => {
    if (view === 'month') setDate(toKey(new Date(sel.getFullYear(), sel.getMonth() + dir, 1)));
    else setDate(toKey(addDays(sel, view === 'week' ? 7 * dir : dir)));
  };

  const toggle = (i: Item) => update(i.id, { done: !i.done }).catch(() => undefined);
  const edit = (i: Item) => setModal({ id: i.id, kind: i.kind, title: i.title, notes: i.notes, date: i.date, time: i.time, priority: i.priority, reminder: i.reminder });
  const del = (i: Item) => { if (confirm(`¿Eliminar «${i.title}»?`)) remove(i.id); };
  const save = async (d: ItemDraft) => {
    try {
      if (modal?.id) await update(modal.id, d); else await create(d);
      setModal(null);
    } catch (e) { setError((e as ApiError).message); }
  };
  const openNew = (date: string) => { setError(null); setModal({ kind: 'task', title: '', notes: '', date, time: null, priority: false, reminder: false }); };

  const title = view === 'month' ? fmtMonth(sel) : view === 'week' ? `${range[0].getDate()} al ${range[1].getDate()} de ${new Intl.DateTimeFormat('es-AR', { month: 'long' }).format(range[1])}` : fmtLong(sel);

  return (
    <div className="page fade-in">
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '.8rem' }}>
        <div><p className="eyebrow">Mi agenda</p><h1>Organizá tus días</h1></div>
        <div className="tabs" role="tablist">
          {(['month', 'week', 'day'] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{{ month: 'Mes', week: 'Semana', day: 'Día' }[v]}</button>
          ))}
        </div>
      </div>

      <div className="cal-nav">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Anterior"><IconChevron dir="left" /></button>
        <h2>{title}</h2>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Siguiente"><IconChevron /></button>
      </div>
      <div style={{ display: 'flex', gap: '.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <button className="btn btn-ghost btn-small" onClick={() => setDate(todayKey())}>Hoy</button>
        <button className="btn btn-primary btn-small" onClick={() => openNew(selected)}><IconPlus /> Nueva tarea o evento</button>
      </div>
      {error && !modal && <div className="error" role="alert">{error}</div>}
      {items === null && <div className="empty">Cargando…</div>}

      {view === 'month' && items && (
        <div className="card">
          <div className="month">
            {DOW.map((d, i) => <div key={i} className="dow">{d}</div>)}
            {Array.from({ length: Math.round((range[1].getTime() - range[0].getTime()) / 86400000) + 1 }, (_, i) => {
              const d = addDays(range[0], i);
              const k = toKey(d);
              const di = byDay(k);
              const m = moonOn(k);
              return (
                <button key={k} className={`day ${d.getMonth() !== sel.getMonth() ? 'other' : ''} ${k === todayKey() ? 'today' : ''} ${k === selected ? 'sel' : ''}`}
                  onClick={() => setDate(k, 'day')} aria-label={`${fmtLong(d)}${di.length ? `, ${di.length} ítems` : ''}${m ? `, ${es.quarters[m.quarter]}` : ''}`}>
                  {d.getDate()}
                  {m && <span className="moon-mark"><MoonIcon angle={QUARTER_ANGLE[m.quarter]} size={13} label={es.quarters[m.quarter]} /></span>}
                  <span className="dots">{di.slice(0, 3).map((x) => <i key={x.id} className={`dot ${x.done ? 'done' : ''}`} />)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === 'week' && items && (
        <div className="week-list">
          {Array.from({ length: 7 }, (_, i) => addDays(range[0], i)).map((d) => {
            const k = toKey(d);
            const m = moonOn(k);
            return (
              <div className="wday" key={k}>
                <h4>
                  <button onClick={() => setDate(k, 'day')} style={{ all: 'unset', cursor: 'pointer', textTransform: 'capitalize', color: k === todayKey() ? 'var(--wine)' : undefined }}>
                    {new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric' }).format(d)}{k === todayKey() ? ' · hoy' : ''}
                  </button>
                  <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => openNew(k)} aria-label={`Agregar el ${fmtLong(d)}`}><IconPlus /></button>
                </h4>
                {m && <div className="small" style={{ color: 'var(--violet)', display: 'flex', alignItems: 'center', gap: 6 }}><MoonIcon angle={QUARTER_ANGLE[m.quarter]} size={14} />{es.quarters[m.quarter]} en {es.signs[m.moonSign]}</div>}
                {byDay(k).length === 0 ? <div className="empty small">Libre</div> : byDay(k).map((it) => <TaskRow key={it.id} item={it} onToggle={toggle} onEdit={edit} onDelete={del} />)}
              </div>
            );
          })}
        </div>
      )}

      {view === 'day' && items && (
        <div className="grid-2">
          <div className="card">
            <div className="card-title"><h3>Tareas y eventos</h3><span className="small muted">{byDay(selected).filter((i) => i.done).length}/{byDay(selected).filter((i) => i.kind === 'task').length} hechas</span></div>
            {moonOn(selected) && <div className="notice" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><MoonIcon angle={QUARTER_ANGLE[moonOn(selected)!.quarter]} size={22} />{es.quarters[moonOn(selected)!.quarter]} en {es.signs[moonOn(selected)!.moonSign]}: {moonOn(selected)!.reflection.theme.toLowerCase()}.</div>}
            {byDay(selected).length === 0 && <div className="empty">Nada agendado. Un día con espacio también es un regalo.</div>}
            {byDay(selected).map((it) => <TaskRow key={it.id} item={it} onToggle={toggle} onEdit={edit} onDelete={del} />)}
            <QuickAdd date={selected} onAdd={async (title) => { try { await create({ kind: 'task', title, notes: '', date: selected, time: null, priority: false, reminder: false }); } catch (e) { setError((e as ApiError).message); } }} />
          </div>
          <DayNotes date={selected} />
        </div>
      )}

      {modal && <ItemModal key={modal.id ?? 'new'} initial={modal} onSave={save} onClose={() => setModal(null)} error={error} />}
    </div>
  );
}

function QuickAdd({ date, onAdd }: { date: string; onAdd: (title: string) => Promise<void> }) {
  const [t, setT] = useState('');
  return (
    <form className="add-row" onSubmit={async (e) => { e.preventDefault(); if (t.trim()) { await onAdd(t.trim()); setT(''); } }}>
      <input type="text" value={t} onChange={(e) => setT(e.target.value)} placeholder="Agregar tarea rápida…" maxLength={200} aria-label={`Nueva tarea para ${date}`} />
      <button className="btn btn-primary btn-small">Sumar</button>
    </form>
  );
}

function DayNotes({ date }: { date: string }) {
  const [text, setText] = useState<string | null>(null);
  const { state, reset } = useAutosave(text ?? '', (v) => api.put(`/planner/notes/${date}`, { text: v }), text !== null);
  useEffect(() => {
    setText(null);
    reset();
    api.get<{ text: string }>(`/planner/notes/${date}`).then((r) => setText(r.text)).catch(() => setText(''));
  }, [date]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="card">
      <div className="card-title"><h3>Notas del día</h3><span className="saved" aria-live="polite">{saveLabel(state)}</span></div>
      <textarea value={text ?? ''} onChange={(e) => setText(e.target.value)} disabled={text === null} placeholder="Ideas, pendientes, algo que no querés olvidar…" style={{ minHeight: 220 }} aria-label="Notas del día" />
      <p className="small muted" style={{ marginTop: '.5rem' }}>Se guarda automáticamente mientras escribís.</p>
    </div>
  );
}
