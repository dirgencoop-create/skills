/** Tarea programada diaria: borra sesiones vencidas, límites viejos y registros de webhooks de más de 30 días. */
import { getRuntime } from '../../server/lambda';
import { cleanup } from '../../server/db';

export default async () => {
  const { db } = await getRuntime();
  await cleanup(db);
  console.log('[cleanup] ok');
};

export const config = { schedule: '@daily' };
