import { useEffect, useRef, useState } from 'react';

export type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

/**
 * Guarda automáticamente `value` con `save` luego de `delay` ms sin cambios.
 * No guarda en el primer render ni cuando `enabled` es falso.
 */
export function useAutosave<T>(value: T, save: (v: T) => Promise<unknown>, enabled: boolean, delay = 800) {
  const [state, setState] = useState<SaveState>('idle');
  const first = useRef(true);
  const saveRef = useRef(save);
  saveRef.current = save;
  const serialized = JSON.stringify(value);

  useEffect(() => {
    if (!enabled) return;
    if (first.current) { first.current = false; return; }
    setState('pending');
    const id = setTimeout(async () => {
      setState('saving');
      try { await saveRef.current(JSON.parse(serialized)); setState('saved'); }
      catch { setState('error'); }
    }, delay);
    return () => clearTimeout(id);
  }, [serialized, enabled, delay]);

  /** Permite reiniciar al cambiar de documento (p. ej. otro día). */
  const reset = () => { first.current = true; setState('idle'); };
  return { state, reset };
}

export function saveLabel(s: SaveState) {
  return { idle: '', pending: 'Escribiendo…', saving: 'Guardando…', saved: 'Guardado ✓', error: 'No se pudo guardar. Reintentaremos al seguir escribiendo.' }[s];
}
