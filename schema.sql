CREATE TABLE IF NOT EXISTS respuestas (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  asistencia TEXT NOT NULL CHECK (asistencia IN ('si', 'no')),
  personas INTEGER NOT NULL,
  fecha TEXT NOT NULL,
  acompanantes TEXT
);

CREATE TABLE IF NOT EXISTS intentos_admin (
  clave TEXT PRIMARY KEY,
  inicio INTEGER NOT NULL,
  intentos INTEGER NOT NULL
);
