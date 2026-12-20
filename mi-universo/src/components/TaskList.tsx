import { useState } from 'react';
import type { Item } from '../lib/api';
import { IconCheck, IconEdit, IconTrash } from './Icons';
import { fmtShortDate } from '../lib/dates';

export function TaskRow({ item, onToggle, onEdit, onDelete, showDate }: {
  item: Item; onToggle: (i: Item) => void; onEdit?: (i: Item) => void; onDelete?: (i: Item) => void; showDate?: boolean;
}) {
  return (
    <div className={`task ${item.done ? 'done' : ''}`}>
      {item.kind === 'task' ? (
        <button className={`task-check ${item.done ? 'on' : ''}`} onClick={() => onToggle(item)}
          aria-label={item.done ? `Marcar «${item.title}» como pendiente` : `Completar «${item.title}»`}>
          {item.done && <IconCheck />}
        </button>
      ) : (
        <span className="task-check" style={{ borderColor: 'var(--violet)', color: 'var(--violet)', fontSize: '.7rem' }} aria-hidden>●</span>
      )}
      <div className="task-body">
        <div className="task-title">{item.title}</div>
        <div className="task-meta">
          {showDate && item.date && <span>{fmtShortDate(item.date)}</span>}
          {item.time && <span>{item.time} h</span>}
          {item.kind === 'event' && <span className="badge violet">Evento</span>}
          {item.priority && <span className="badge gold">Prioridad</span>}
          {item.reminder && <span className="badge">Recordatorio</span>}
          {item.notes && <span title={item.notes}>· {item.notes.slice(0, 40)}{item.notes.length > 40 ? '…' : ''}</span>}
        </div>
      </div>
      <div className="task-actions">
        {onEdit && <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => onEdit(item)} aria-label={`Editar «${item.title}»`}><IconEdit /></button>}
        {onDelete && <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => onDelete(item)} aria-label={`Eliminar «${item.title}»`}><IconTrash /></button>}
      </div>
    </div>
  );
}

export interface ItemDraft {
  kind: 'task' | 'event'; title: string; notes: string; date: string | null; time: string | null;
  priority: boolean; reminder: boolean;
}

export function ItemModal({ initial, onSave, onClose, error }: {
  initial: ItemDraft & { id?: string }; onSave: (d: ItemDraft) => void; onClose: () => void; error?: string | null;
}) {
  const [d, setD] = useState<ItemDraft>(initial);
  const set = <K extends keyof ItemDraft>(k: K, v: ItemDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <div className="modal-back" onClick={onClose} role="presentation">
      <form className="modal" role="dialog" aria-modal="true" aria-label={initial.id ? 'Editar' : 'Nuevo'}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSave(d); }}>
        <div className="card-title"><h3>{initial.id ? 'Editar' : 'Agregar a tu agenda'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button></div>
        {error && <div className="error">{error}</div>}
        <div className="tabs" style={{ marginBottom: '1rem' }}>
          <button type="button" className={d.kind === 'task' ? 'on' : ''} onClick={() => set('kind', 'task')}>Tarea</button>
          <button type="button" className={d.kind === 'event' ? 'on' : ''} onClick={() => set('kind', 'event')}>Evento</button>
        </div>
        <label className="field"><span>Título</span>
          <input type="text" value={d.title} onChange={(e) => set('title', e.target.value)} required maxLength={200} autoFocus /></label>
        <div className="row">
          <label className="field"><span>Fecha</span>
            <input type="date" value={d.date ?? ''} onChange={(e) => set('date', e.target.value || null)} /></label>
          <label className="field"><span>Hora (opcional)</span>
            <input type="time" value={d.time ?? ''} onChange={(e) => set('time', e.target.value || null)} /></label>
        </div>
        <label className="field"><span>Notas</span>
          <textarea value={d.notes} onChange={(e) => set('notes', e.target.value)} maxLength={5000} /></label>
        <div style={{ display: 'grid', gap: '.6rem', marginBottom: '1.2rem' }}>
          {d.kind === 'task' && <label className="check"><input type="checkbox" checked={d.priority} onChange={(e) => set('priority', e.target.checked)} /> Es una de mis 3 prioridades del día</label>}
          <label className="check"><input type="checkbox" checked={d.reminder} onChange={(e) => set('reminder', e.target.checked)} /> Mostrar como recordatorio en mi panel</label>
        </div>
        <button className="btn btn-primary btn-block" type="submit">Guardar</button>
      </form>
    </div>
  );
}
