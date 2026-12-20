/** API de MI UNIVERSO como Netlify Function: atiende todo /api/*. */
import { getRuntime } from '../../server/lambda';

export default async (req: Request) => {
  try {
    const { app } = await getRuntime();
    return await app.fetch(req);
  } catch (e) {
    // No se esconde: queda en los logs de la función y la app muestra un error claro.
    console.error('[api] no se pudo iniciar', e);
    return Response.json({ error: 'El servidor no está disponible en este momento. Probá de nuevo en unos minutos.' }, { status: 503 });
  }
};

export const config = { path: '/api/*' };
