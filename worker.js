const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});

async function authorized(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const supplied = request.headers.get('authorization') || '';
  let credentials;
  try { credentials = atob(supplied.startsWith('Basic ') ? supplied.slice(6) : ''); } catch { return false; }
  const separator = credentials.indexOf(':');
  const username = separator < 0 ? '' : credentials.slice(0, separator);
  const password = separator < 0 ? '' : credentials.slice(separator + 1);
  const digest = async value => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  const [actual, expected] = await Promise.all([digest(`${username}\n${password}`), digest(`${env.ADMIN_USERNAME || 'admin'}\n${env.ADMIN_PASSWORD}`)]);
  let mismatch = 0;
  for (let i = 0; i < actual.length; i++) mismatch |= actual[i] ^ expected[i];
  return mismatch === 0;
}

async function listAttendance(request, env) {
  if (request.method !== 'GET') return json({ error: 'Método no permitido' }, 405);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  const key = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  const now = Math.floor(Date.now() / 1000);
  const attempt = await env.DB.prepare('INSERT INTO intentos_admin (clave, inicio, intentos) VALUES (?, ?, 1) ON CONFLICT(clave) DO UPDATE SET intentos = CASE WHEN inicio < excluded.inicio - 900 THEN 1 ELSE intentos + 1 END, inicio = CASE WHEN inicio < excluded.inicio - 900 THEN excluded.inicio ELSE inicio END RETURNING intentos').bind(key, now).first();
  if (attempt.intentos > 10) return json({ error: 'Demasiados intentos. Inténtalo más tarde.' }, 429);
  if (!await authorized(request, env)) return json({ error: 'Usuario o contraseña incorrectos' }, 401);
  await env.DB.prepare('DELETE FROM intentos_admin WHERE clave = ?').bind(key).run();
  const result = await env.DB.prepare('SELECT nombre, asistencia, personas, fecha, acompanantes FROM respuestas ORDER BY fecha DESC').all();
  return json({ respuestas: result.results.map(row => ({ ...row, acompanantes: row.acompanantes ? JSON.parse(row.acompanantes) : null })) });
}

async function saveAttendance(request, env) {
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return json({ error: 'Formato no válido' }, 415);
  if (Number(request.headers.get('content-length') || 0) > 16384) return json({ error: 'Datos demasiado extensos' }, 413);
  let data;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > 16384) return json({ error: 'Datos demasiado extensos' }, 413);
    data = JSON.parse(text);
  } catch { return json({ error: 'Datos no válidos' }, 400); }
  const nombre = typeof data?.nombre === 'string' ? data.nombre.trim() : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data?.id || '') || nombre.length < 2 || nombre.length > 120 || !['si', 'no'].includes(data.asistencia) || !Number.isInteger(data.personas) || (data.asistencia === 'si' ? data.personas < 1 || data.personas > 20 : data.personas !== 0)) return json({ error: 'Revisa los datos ingresados' }, 400);
  const invitados = data.acompanantes;
  if (invitados !== undefined && (!Array.isArray(invitados) || invitados.length !== (data.asistencia === 'si' ? data.personas - 1 : 0) || invitados.some(n => typeof n !== 'string' || n.trim().length < 2 || n.trim().length > 120))) return json({ error: 'Escribe el nombre de cada acompañante' }, 400);
  const acompanantes = invitados === undefined ? null : JSON.stringify(invitados.map(n => n.trim()));
  const existing = await env.DB.prepare('SELECT nombre, asistencia, personas, acompanantes FROM respuestas WHERE id = ?').bind(data.id).first();
  if (existing && (existing.nombre !== nombre || existing.asistencia !== data.asistencia || existing.personas !== data.personas || existing.acompanantes !== acompanantes)) return json({ error: 'La confirmación ya existe con otros datos' }, 409);
  await env.DB.prepare('INSERT OR IGNORE INTO respuestas (id, nombre, asistencia, personas, fecha, acompanantes) VALUES (?, ?, ?, ?, ?, ?)').bind(data.id, nombre, data.asistencia, data.personas, new Date().toISOString(), acompanantes).run();
  return json({ guardado: true });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/asistencia') {
      try { return await saveAttendance(request, env); }
      catch { return json({ error: 'No fue posible guardar la confirmación' }, 503); }
    }
    if (path === '/api/admin/respuestas') {
      try { return await listAttendance(request, env); }
      catch { return json({ error: 'No fue posible cargar las confirmaciones' }, 503); }
    }
    if (path.startsWith('/api/admin')) return json({ error: 'No encontrado' }, 404);
    return env.ASSETS.fetch(request);
  },
};
