/** Utilidades de fechas en la zona horaria del dispositivo. Semana de lunes a domingo. */
export const pad = (n: number) => String(n).padStart(2, '0');
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayKey = () => toKey(new Date());
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfWeek = (d: Date) => { const x = new Date(d); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); x.setHours(0, 0, 0, 0); return x; };
export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-AR', o);
export const fmtLong = (d: Date) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(d);
export const fmtMonth = (d: Date) => fmt({ month: 'long', year: 'numeric' }).format(d);
export const fmtDayShort = (d: Date) => fmt({ weekday: 'short' }).format(d).replace('.', '');
export const fmtDateTime = (iso: string) => fmt({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)) + ' h';
export const fmtShortDate = (k: string) => fmt({ day: 'numeric', month: 'short' }).format(fromKey(k));
export const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 6) return 'Buenas noches';
  if (h < 13) return 'Buen día';
  if (h < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

/** Heurística de hemisferio por zona horaria del dispositivo (para dibujar la Luna como se ve). */
export function isSouthernHemisphere(): boolean {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  return /^(America\/(Argentina|Santiago|Montevideo|Asuncion|Sao_Paulo|La_Paz|Lima)|Australia\/|Pacific\/(Auckland|Fiji)|Africa\/(Johannesburg|Maputo|Harare)|Antarctica\/)/.test(tz);
}
