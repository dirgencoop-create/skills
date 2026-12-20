/** Cliente HTTP de la API. Las cookies de sesión viajan automáticamente (mismo origen). */
export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: { 'x-requested-with': 'mi-universo', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Sin conexión. Revisá tu internet e intentá de nuevo.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 402) window.dispatchEvent(new CustomEvent('mu:no-access'));
    if (res.status === 401) window.dispatchEvent(new CustomEvent('mu:unauthorized'));
    throw new ApiError(res.status, data.error ?? 'Ocurrió un error.', data.code);
  }
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
  put: <T>(p: string, b: unknown) => request<T>('PUT', p, b),
  patch: <T>(p: string, b: unknown) => request<T>('PATCH', p, b),
  del: <T>(p: string, b?: unknown) => request<T>('DELETE', p, b),
};

export interface Item {
  id: string; kind: 'task' | 'event'; date: string | null; time: string | null;
  done: boolean; priority: boolean; reminder: boolean; title: string; notes: string;
}
