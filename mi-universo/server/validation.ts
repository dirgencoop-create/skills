/** Esquemas de validación compartidos por las rutas (zod). */
import { z } from 'zod';

export const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (AAAA-MM-DD).');
export const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida (HH:MM).');

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Ingresá tu nombre o apodo.').max(60),
  email: z.string().trim().toLowerCase().email('Email inválido.').max(254),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(200),
});
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email inválido.'),
  password: z.string().min(1).max(200),
});

export const birthSchema = z.object({
  name: z.string().trim().min(1).max(60),
  date: dateStr,
  time: timeStr.nullable(),
  placeId: z.number().int().positive(),
});

export const itemSchema = z.object({
  kind: z.enum(['task', 'event']).default('task'),
  title: z.string().trim().min(1, 'Escribí un título.').max(200),
  notes: z.string().max(5000).default(''),
  date: dateStr.nullable().default(null),
  time: timeStr.nullable().default(null),
  priority: z.boolean().default(false),
  reminder: z.boolean().default(false),
  done: z.boolean().default(false),
});
export const itemPatchSchema = itemSchema.partial();

export const MOODS = ['radiante', 'tranquila', 'agradecida', 'cansada', 'ansiosa', 'triste', 'enojada', 'inspirada', 'sensible', 'confundida'] as const;

export const journalSchema = z.object({
  energy: z.number().int().min(1).max(5).nullable().default(null),
  moods: z.array(z.enum(MOODS)).max(5).default([]),
  feel: z.string().max(5000).default(''),
  prioritize: z.string().max(2000).default(''),
  release: z.string().max(2000).default(''),
  grateful: z.string().max(2000).default(''),
  learned: z.string().max(2000).default(''),
  manifest: z.string().max(2000).default(''),
  free: z.string().max(20000).default(''),
});
export type JournalEntry = z.infer<typeof journalSchema>;

export function zodMessage(err: z.ZodError): string {
  return err.issues[0]?.message ?? 'Datos inválidos.';
}
