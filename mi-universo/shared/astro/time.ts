/**
 * Conversión de hora civil local (con zona horaria histórica IANA) a UTC.
 *
 * Luxon usa la base tzdata incluida en ICU/Intl, que contiene los cambios
 * históricos de huso y horario de verano (por ejemplo los de Argentina en
 * 1963–1969, 1974, 1988–1993 y 2007–2009). Detectamos también los dos casos
 * delicados: horas inexistentes (salto de primavera) y horas ambiguas
 * (cuando el reloj se atrasa y la misma hora ocurre dos veces).
 */
import { DateTime } from 'luxon';

export interface LocalDateTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
}

export type TimeWarning = 'nonexistent-local-time' | 'ambiguous-local-time';

export interface UtcConversion {
  utc: Date;
  /** Desfase respecto de UTC en minutos (ej. -180 para UTC-3). */
  offsetMinutes: number;
  /** Nombre de la zona usada. */
  zone: string;
  isDst: boolean;
  warnings: TimeWarning[];
  /** Si la hora era ambigua, el otro instante posible. */
  alternativeUtc?: Date;
}

export function isValidZone(zone: string): boolean {
  return DateTime.local().setZone(zone).isValid;
}

export function localToUtc(local: LocalDateTime, zone: string): UtcConversion {
  if (!isValidZone(zone)) throw new Error(`Zona horaria inválida: ${zone}`);
  const dt = DateTime.fromObject(
    { year: local.year, month: local.month, day: local.day, hour: local.hour, minute: local.minute },
    { zone },
  );
  if (!dt.isValid) throw new Error(`Fecha u hora inválida: ${dt.invalidExplanation ?? ''}`);

  const warnings: TimeWarning[] = [];
  let alternativeUtc: Date | undefined;

  // Hora inexistente: Luxon la desplaza; lo detectamos comparando campos.
  if (dt.hour !== local.hour || dt.minute !== local.minute || dt.day !== local.day) {
    warnings.push('nonexistent-local-time');
  } else {
    // Hora ambigua: buscamos otro desfase (vigente ±1 día) que produzca la misma hora local.
    const localMillisAsUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute);
    const candidates = new Set<number>([
      dt.offset,
      dt.minus({ days: 1 }).offset,
      dt.plus({ days: 1 }).offset,
    ]);
    for (const off of candidates) {
      if (off === dt.offset) continue;
      const instant = localMillisAsUtc - off * 60_000;
      const back = DateTime.fromMillis(instant, { zone });
      if (back.offset === off && back.hour === local.hour && back.minute === local.minute && back.day === local.day) {
        warnings.push('ambiguous-local-time');
        alternativeUtc = new Date(instant);
        break;
      }
    }
  }

  return {
    utc: dt.toUTC().toJSDate(),
    offsetMinutes: dt.offset,
    zone,
    isDst: dt.isInDST,
    warnings,
    alternativeUtc,
  };
}

/** Formatea un desfase en minutos como "UTC-03:00". */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}
