import { createServer } from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
const publicRoot = path.join(root, "dist");
const dataRoot = process.env.BODA_DATA_DIR || path.join(root, "datos");
await mkdir(dataRoot, { recursive: true });
const db = new DatabaseSync(path.join(dataRoot, "asistencia.sqlite"));
db.exec(`CREATE TABLE IF NOT EXISTS respuestas (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL, asistencia TEXT NOT NULL,
  personas INTEGER NOT NULL, fecha TEXT NOT NULL
)`);
const insert = db.prepare("INSERT OR IGNORE INTO respuestas (id, nombre, asistencia, personas, fecha) VALUES (?, ?, ?, ?, ?)");
const find = db.prepare("SELECT nombre, asistencia, personas FROM respuestas WHERE id = ?");
const all = db.prepare("SELECT nombre, asistencia, personas, fecha FROM respuestas ORDER BY fecha DESC");
const adminPassword = process.env.BODA_ADMIN_PASSWORD;
const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".ics": "text/calendar; charset=utf-8" };

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  response.end(JSON.stringify(body));
}

function authorized(request) {
  if (!adminPassword) return false;
  const supplied = request.headers.authorization?.replace(/^Bearer /, "") || "";
  const hash = value => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(supplied), hash(adminPassword));
}

createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/api/asistencia" && request.method === "POST") {
    try {
      let body = "";
      for await (const chunk of request) {
        body += chunk;
        if (body.length > 4096) return json(response, 413, { error: "Datos demasiado extensos" });
      }
      const data = JSON.parse(body);
      const name = typeof data.nombre === "string" ? data.nombre.trim() : "";
      const valid = /^[0-9a-f-]{36}$/i.test(data.id || "") && name.length >= 2 && name.length <= 120 &&
        ["si", "no"].includes(data.asistencia) && Number.isInteger(data.personas) &&
        (data.asistencia === "si" ? data.personas >= 1 && data.personas <= 20 : data.personas === 0);
      if (!valid) return json(response, 400, { error: "Revisa los datos ingresados" });
      const existing = find.get(data.id);
      if (existing && (existing.nombre !== name || existing.asistencia !== data.asistencia || existing.personas !== data.personas)) {
        return json(response, 409, { error: "La confirmación ya existe con otros datos" });
      }
      insert.run(data.id, name, data.asistencia, data.personas, new Date().toISOString());
      return json(response, 200, { guardado: true });
    } catch {
      return json(response, 400, { error: "No se pudo procesar la confirmación" });
    }
  }
  if (url.pathname === "/api/admin/respuestas" && request.method === "GET") {
    if (!authorized(request)) return json(response, 401, { error: "Acceso no autorizado" });
    return json(response, 200, { respuestas: all.all() });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return json(response, 405, { error: "Método no permitido" });
  const relative = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (!/^(?:assets\/)?[a-z0-9.-]+$/i.test(relative) || relative.includes("..")) return json(response, 404, { error: "No encontrado" });
  try {
    const data = await readFile(path.join(publicRoot, relative));
    response.writeHead(200, { "Content-Type": mime[path.extname(relative)] || "application/octet-stream", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    response.end(request.method === "HEAD" ? undefined : data);
  } catch {
    json(response, 404, { error: "No encontrado" });
  }
}).listen(Number(process.env.BODA_PORT || 3000), "127.0.0.1", () => {
  console.log(`Invitación disponible en http://127.0.0.1:${process.env.BODA_PORT || 3000}/`);
  if (!adminPassword) console.log("Define BODA_ADMIN_PASSWORD para habilitar el acceso al panel de respuestas.");
});
