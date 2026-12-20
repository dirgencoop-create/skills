/**
 * Habilitación manual de acceso (soporte, regalos, pruebas internas o ventas
 * cobradas fuera de la integración automática).
 *
 *   npm run grant-access -- compradora@mail.com
 *   npm run grant-access -- compradora@mail.com --revoke
 */
import { openDb } from '../db';
import { grantAccess, revokeByEmail } from '../access';

const [email, flag] = process.argv.slice(2);
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Uso: npm run grant-access -- email@dominio.com [--revoke]');
  process.exit(1);
}
const db = await openDb();
if (flag === '--revoke') {
  console.log(`Accesos revocados: ${await revokeByEmail(db, email, 'manual-revoke')}`);
} else {
  console.log(`Acceso para ${email}: ${await grantAccess(db, { email, source: 'manual', note: 'grant-access script' })}`);
}

await db.close();
