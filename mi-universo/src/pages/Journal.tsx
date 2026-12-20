/** Mi diario: registro emocional guiado + escritura libre, con guardado automático. */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useAutosave, saveLabel } from '../lib/useAutosave';
import { addDays, fmtLong, fmtShortDate, fromKey, toKey, todayKey } from '../lib/dates';
import { IconChevron } from '../components/Icons';

const MOOD_LABEL: Record<string, string> = {
  radiante: 'Radiante', tranquila: 'Tranquila', agradecida: 'Agradecida', cansada: 'Cansada', ansiosa: 'Ansiosa',
  triste: 'Triste', enojada: 'Enojada', inspirada: 'Inspirada', sensible: 'Sensible', confundida: 'Confundida',
};
const QUESTIONS = [
  ['feel', '¿Cómo me siento hoy?'],
  ['prioritize', '¿Qué quiero priorizar?'],
  ['release', '¿Qué necesito soltar?'],
  ['grateful', '¿Qué agradezco?'],
  ['learned', '¿Qué aprendí?'],
  ['manifest', '¿Qué deseo manifestar?'],
] as const;

interface Entry {
  energy: number | null; moods: string[]; feel: string; prioritize: string; release: string;
  grateful: string; learned: string; manifest: string; free: string;
}
const EMPTY: Entry = { energy: null, moods: [], feel: '', prioritize: '', release: '', grateful: '', learned: '', manifest: '', free: '' };

export function JournalPage() {
  const [params, setParams] = useSearchParams();
  const date = params.get('date') || todayKey();
  const prompt = params.get('prompt');
  const [entry, setEntry] = useState<Entry | null>(null);
  const [history, setHistory] = useState<{ date: string; moods: string[]; preview: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { state, reset } = useAutosave(entry, (v) => api.put(`/journal/${date}`, v), entry !== null);

  useEffect(() => {
    setEntry(null);
    reset();
    api.get<{ entry: Entry | null }>(`/journal/${date}`)
      .then((r) => setEntry({ ...EMPTY, ...(r.entry ?? {}) }))
      .catch((e) => setError((e as ApiError).message));
  }, [date]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const to = todayKey();
    const from = toKey(addDays(new Date(), -60));
    api.get<{ entries: { date: string; moods: string[]; preview: string }[] }>(`/journal?from=${from}&to=${to}`)
      .then((r) => setHistory(r.entries)).catch(() => undefined);
  }, [state === 'saved']); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Entry>(k: K, v: Entry[K]) => setEntry((e) => (e ? { ...e, [k]: v } : e));
  const toggleMood = (m: string) => entry && set('moods', entry.moods.includes(m) ? entry.moods.filter((x) => x !== m) : entry.moods.length < 5 ? [...entry.moods, m] : entry.moods);
  const goto = (k: string) => setParams({ date: k });
  const isFuture = date > todayKey();

  return (
    <div className="page fade-in" style={{ maxWidth: 760 }}>
      <div className="page-head">
        <p className="eyebrow">Mi diario · privado</p>
        <h1>Un momento para vos</h1>
      </div>
      <div className="cal-nav">
        <button className="icon-btn" onClick={() => goto(toKey(addDays(fromKey(date), -1)))} aria-label="Día anterior"><IconChevron dir="left" /></button>
        <h2 style={{ fontSize: '1.4rem' }}>{date === todayKey() ? 'Hoy, ' : ''}{fmtLong(fromKey(date))}</h2>
        <button className="icon-btn" onClick={() => goto(toKey(addDays(fromKey(date), 1)))} aria-label="Día siguiente" disabled={date >= todayKey()}><IconChevron /></button>
      </div>
      <p className="saved center" aria-live="polite">{saveLabel(state) || 'Se guarda automáticamente.'}</p>
      {error && <div className="error">{error}</div>}
      {isFuture && <div className="notice">Estás mirando un día futuro: podés anotar intenciones.</div>}
      {prompt && <div className="card" style={{ background: 'var(--violet-soft)' }}><div className="eyebrow">Propuesta lunar</div><span className="prompt" style={{ background: 'transparent' }}>{prompt}</span></div>}

      {entry === null ? <div className="empty">Abriendo tu diario…</div> : (
        <>
          <div className="card">
            <h3>Mi estado de hoy</h3>
            <span className="small muted">Energía</span>
            <div className="energy" role="radiogroup" aria-label="Nivel de energía" style={{ margin: '.4rem 0 1rem' }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} role="radio" aria-checked={entry.energy === n} className={entry.energy === n ? 'on' : ''} onClick={() => set('energy', entry.energy === n ? null : n)}>
                  {['Muy baja', 'Baja', 'Media', 'Alta', 'Plena'][n - 1]}
                </button>
              ))}
            </div>
            <span className="small muted">Emociones (hasta 5)</span>
            <div className="chips" style={{ marginTop: '.4rem' }}>
              {Object.entries(MOOD_LABEL).map(([k, l]) => (
                <button key={k} className={`chip ${entry.moods.includes(k) ? 'on' : ''}`} aria-pressed={entry.moods.includes(k)} onClick={() => toggleMood(k)}>{l}</button>
              ))}
            </div>
          </div>
          <div className="card">
            {QUESTIONS.map(([k, q]) => (
              <label key={k} style={{ display: 'block', marginBottom: '1.1rem' }}>
                <span className="journal-q">{q}</span>
                <textarea value={entry[k]} onChange={(e) => set(k, e.target.value)} maxLength={2000} rows={2} />
              </label>
            ))}
          </div>
          <div className="card">
            <label><span className="journal-q">Escritura libre</span>
              <textarea value={entry.free} onChange={(e) => set('free', e.target.value)} maxLength={20000} style={{ minHeight: 220 }} placeholder="Lo que necesites decir, sin filtro." /></label>
          </div>
        </>
      )}

      {history.length > 0 && (
        <div className="card">
          <h3>Entradas recientes</h3>
          {history.map((h) => (
            <button key={h.date} onClick={() => goto(h.date)} className="task" style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid var(--line)', cursor: 'pointer', font: 'inherit' }}>
              <div className="task-body">
                <div className="task-title">{fmtShortDate(h.date)} {h.moods.length > 0 && <span className="small muted">· {h.moods.map((m) => MOOD_LABEL[m]).join(', ')}</span>}</div>
                <div className="task-meta">{h.preview || 'Sin texto'}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
