import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type Item } from './api';
import type { ItemDraft } from '../components/TaskList';

/** Carga y modifica los ítems de agenda de un rango de fechas. Cada cambio se guarda al instante. */
export function useItems(from: string, to: string) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.get<{ items: Item[] }>(`/planner/items?from=${from}&to=${to}`);
      setItems(r.items);
      setError(null);
    } catch (e) { setError((e as ApiError).message); setItems([]); }
  }, [from, to]);

  useEffect(() => { setItems(null); load(); }, [load]);

  const create = async (d: ItemDraft) => {
    const r = await api.post<{ item: Item }>('/planner/items', d);
    setItems((xs) => [...(xs ?? []), r.item]);
    return r.item;
  };
  const update = async (id: string, patch: Partial<ItemDraft> & { done?: boolean }) => {
    const prev = items;
    setItems((xs) => xs?.map((x) => (x.id === id ? { ...x, ...patch } as Item : x)) ?? null); // optimista
    try {
      const r = await api.patch<{ item: Item }>(`/planner/items/${id}`, patch);
      setItems((xs) => xs?.map((x) => (x.id === id ? r.item : x)) ?? null);
      return r.item;
    } catch (e) { setItems(prev); setError((e as ApiError).message); throw e; }
  };
  const remove = async (id: string) => {
    const prev = items;
    setItems((xs) => xs?.filter((x) => x.id !== id) ?? null);
    try { await api.del(`/planner/items/${id}`); }
    catch (e) { setItems(prev); setError((e as ApiError).message); }
  };

  return { items, error, setError, reload: load, create, update, remove };
}
