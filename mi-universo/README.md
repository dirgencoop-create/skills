# MI UNIVERSO — Agenda astrológica personalizada

Mini‑app web (mobile first) que combina carta natal, agenda, calendario lunar y diario íntimo.
Compra única; el acceso se habilita por el email de la compradora.

## Ejecutar localmente

Requisitos: Node.js 20 o superior.

```bash
cd mi-universo
npm install
cp .env.example .env          # en desarrollo puede quedar casi vacío
npm run dev                   # API en :8787 + web en http://localhost:5173
```

En tu compu no hace falta instalar ninguna base: si `DATABASE_URL` está vacía se usa **PGlite**
(un Postgres real embebido) guardado en `.data/pglite`. Es el mismo SQL que corre en Neon.

Para usar la app sin pasar por un pago real, habilitá tu email a mano:

```bash
npm run grant-access -- tu@email.com            # habilitar
npm run grant-access -- tu@email.com --revoke   # revocar
```

(Con PGlite, corré el script con `npm run dev` detenido: PGlite admite un solo proceso a la vez.
Con el servidor andando, o en producción, usá el endpoint de administración descripto abajo.)

Otros comandos:

```bash
npm test            # pruebas (motor astrológico + API)
npm run typecheck   # TypeScript
npm run build       # compila el frontend en dist/
npm start           # servidor Node propio (requiere DATABASE_URL); en Netlify no se usa
```

## Arquitectura

| Capa | Tecnología | Por qué |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript, CSS propio | Liviano, rápido, sin dependencias de UI pesadas |
| Backend | Hono como Netlify Function (o Node en local) | API pequeña, tipada y portable |
| Base de datos | Postgres: Neon en producción, PGlite en local y pruebas | Serverless (sin conexiones persistentes), plan gratis para validar |
| Auth | Email + contraseña (scrypt), cookie de sesión httpOnly | Sin servicios externos ni costos |
| Cálculo astral | astronomy-engine (MIT) + casas Placidus propias | Precisión ~1′ y licencia libre para uso comercial |
| Zonas horarias | Luxon + tzdata de ICU | Husos y horario de verano históricos |
| Ciudades | all-the-cities (GeoNames, CC BY 4.0) + tz-lookup (CC0) | Búsqueda offline, sin API paga |
| Pagos | Adaptador de webhooks de Impultienda (`server/payments/`) | Desacoplado: otro proveedor = otro adaptador |

```
shared/astro     motor astrológico (efemérides, casas, aspectos, luna, zonas horarias)
shared/i18n      textos e interpretaciones (es; preparado para en/pt)
server/          API, auth, cifrado, base de datos, pagos
netlify/         funciones: api (todo /api/*) y cleanup (tarea diaria)
src/             app React (landing, auth, panel, agenda, luna, diario, perfil)
tests/           pruebas con vitest
```

### Por qué no Swiss Ephemeris
Swiss Ephemeris es la referencia profesional, pero su licencia es **AGPL** o **licencia comercial paga**
(Astrodienst). Usarla en un SaaS cerrado obliga a publicar el código o a comprar la licencia.
astronomy-engine (MIT) da precisión de ~1 minuto de arco frente a JPL Horizons, muy por debajo de lo
relevante en astrología natal. Si más adelante querés Swiss Ephemeris, el cálculo está aislado en
`shared/astro/ephemeris.ts`.

### Cómo se valida el cálculo
- Sol en 0° Aries/Cáncer en equinoccio y solsticio 2024; conjunción Sol‑Luna en el eclipse del 08/04/2024.
- Fases lunares contra fechas publicadas (±3 min); Mercurio retrógrado en abril 2024; ingresos de Júpiter/Plutón.
- Ascendente verificado **geométricamente**: el punto calculado está en el horizonte este (altura 0°) y el MC en el meridiano.
- Cúspides Placidus verificadas contra su definición (división en tercios del semiarco).
- Horario de verano histórico de Argentina (1990, 2008), horas inexistentes y ambiguas.
- Hora desconocida: no se calculan Ascendente, MC ni casas; si la Luna cambió de signo ese día se muestran ambos.

## Privacidad y seguridad
- Datos de nacimiento, carta, diario, tareas y notas cifrados en reposo con AES‑256‑GCM (`DATA_ENCRYPTION_KEY`).
- Contraseñas con scrypt; sesiones con token aleatorio guardado como hash; cookie httpOnly, SameSite=Lax, Secure en producción.
- Protección CSRF por encabezado propio, CSP estricta, límite de intentos de login/registro (guardado en la base, así funciona aunque cada pedido lo atienda una instancia distinta).
- Cada consulta filtra por usuaria (probado: una usuaria no puede leer ni editar datos de otra).
- Borrado de cuenta con todos sus datos desde el perfil.

## Pagos con Impultienda (Etapa 3, ya preparada)

Flujo: compra en Impultienda → webhook `order.approved` → se registra el email como habilitado →
la compradora crea su cuenta con ese email (o, si ya la tenía, toca «Ya compré: verificar»).
Un `order.refunded` o `order.chargeback` revoca el acceso.

1. En Impultienda, producto con entrega **«Link externo»** apuntando a `https://TU-DOMINIO/registro`.
2. **Configuraciones → Webhooks → Agregar endpoint** (requiere plan Max o superior):
   URL `https://TU-DOMINIO/api/webhooks/impultienda`, tienda = la de MI UNIVERSO,
   eventos «Pago confirmado», «Reembolso» y «Contracargo».
3. Copiar la **clave de firma** a `IMPULTIENDA_WEBHOOK_SECRET` (y opcionalmente el token a `IMPULTIENDA_WEBHOOK_TOKEN`).
4. Tocar **«Probar»** en el endpoint y revisar el resultado:
   `curl -H "Authorization: Bearer $ADMIN_TOKEN" https://TU-SITIO.netlify.app/api/admin/webhook-events`
   Los eventos de prueba se registran pero no habilitan acceso salvo `IMPULTIENDA_ACCEPT_TEST_EVENTS=true`.

**Pendiente de confirmar:** la documentación pública de webhooks (impultienda.ar/docs/webhooks) no fue
accesible desde el entorno de desarrollo. El adaptador acepta las variantes estándar de firma HMAC‑SHA256 y
varias rutas para el email y la orden. Si la prueba devuelve `rejected:bad-signature` o `error:missing-email`,
hay que ajustar `server/payments/impultienda.ts` al formato real (es un cambio chico y está cubierto por pruebas).
Mientras tanto se puede habilitar a mano:

```bash
curl -X POST https://TU-SITIO.netlify.app/api/admin/access \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "x-requested-with: mi-universo" \
  -H "content-type: application/json" -d '{"email":"compradora@mail.com"}'
# para revocar: -d '{"email":"compradora@mail.com","revoke":true}'
```

Sin plan Max no hay webhooks: la alternativa es exportar ventas desde Impultienda y habilitar a mano (endpoint de arriba o `grant-access`).

## Publicar en Netlify + Neon

La app queda como sitio estático (`dist/`) + una función serverless que atiende `/api/*`
(`netlify/functions/api.mts`) + una tarea programada diaria de limpieza (`cleanup.mts`).
La configuración está en `netlify.toml`.

**1. Base de datos en Neon** (neon.tech)
- Crear un proyecto. Región sugerida: **AWS US East 2 (Ohio)**, la misma región por defecto de las
  funciones de Netlify, para que cada consulta tarde lo menos posible.
- En *Connect*, copiar la connection string (`postgresql://...`). Las tablas se crean solas en el
  primer pedido (migraciones idempotentes en `server/db.ts`).
- Alternativa: la integración **Neon** de Netlify crea la base y la variable `NETLIFY_DATABASE_URL`;
  la app la reconoce sin más configuración.

**2. Sitio en Netlify** (app.netlify.com → *Add new project → Import from Git*)
- Repositorio: este. **Base directory: `mi-universo`** (build y publish se leen de `netlify.toml`).
- *Site configuration → Environment variables* (nunca en el código):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | connection string de Neon (no hace falta si usaste la integración) |
| `DATA_ENCRYPTION_KEY` | `openssl rand -base64 32` — **guardala aparte**: sin ella los datos cifrados no se recuperan |
| `APP_URL` | `https://TU-SITIO.netlify.app` (o tu dominio) |
| `CHECKOUT_URL` | link del checkout de Impultienda |
| `ADMIN_TOKEN` | `openssl rand -hex 24` |
| `IMPULTIENDA_WEBHOOK_SECRET` / `_TOKEN` | del endpoint de webhooks (ver arriba) |

- Deploy. Comprobar: `https://TU-SITIO.netlify.app/api/health` debe responder `{"ok":true}`.
  Si responde 503, el log de la función (*Logs → Functions → api*) dice qué falta.

**3. Impultienda**: cargar `https://TU-SITIO.netlify.app/api/webhooks/impultienda` como endpoint y tocar «Probar».

**Costos** (verificalos al contratar, cambian seguido): Netlify y Neon tienen planes gratuitos que alcanzan
para validar el producto con las primeras clientas. Neon gratis «duerme» la base tras unos minutos sin uso:
el primer pedido después de una pausa tarda un poco más (alrededor de un segundo). Si el tráfico crece,
ambos tienen planes pagos mensuales: revisá los precios vigentes en sus sitios antes de pasarte.

**Backups:** Neon guarda historial para restaurar a un punto anterior (la ventana depende del plan).
Para una copia propia: `pg_dump "$DATABASE_URL" > backup.sql`.

También funciona en cualquier servidor Node (`npm run build && npm start` con `DATABASE_URL`).

## Etapas
- **Etapa 1 (esta entrega):** landing, registro/ingreso, datos de nacimiento, carta natal, perfil, panel,
  agenda (mes/semana/día), tareas, eventos, notas, diario, calendario lunar, persistencia, control de acceso.
- **Etapa 2:** hábitos, objetivos, PWA instalable (manifest + service worker), animaciones y gráficos.
- **Etapa 3:** activar webhooks reales, correos transaccionales, página de venta definitiva, medición de conversiones.
- **Etapa 4:** tránsitos, revolución solar, compatibilidad, numerología, PDF, inglés y portugués.

> MI UNIVERSO usa la astrología como lenguaje simbólico para la reflexión personal. No es una ciencia ni reemplaza consejo profesional.
