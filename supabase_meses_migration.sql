-- ============================================================
--  MIGRACIÓN: Tabla `meses` para gestión dinámica de meses
--  Ejecutar en: Supabase > SQL Editor > New Query
-- ============================================================

CREATE TABLE IF NOT EXISTS meses (
  id          BIGSERIAL PRIMARY KEY,
  key         TEXT UNIQUE NOT NULL,
  label       TEXT NOT NULL,
  short_label TEXT NOT NULL,
  hidden      BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Habilitar Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE meses;

-- Habilitar RLS y política pública (igual que las demás tablas)
ALTER TABLE meses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_meses" ON meses FOR ALL TO anon USING (true) WITH CHECK (true);

-- Insertar los 10 meses iniciales de 2026 (si no existen)
INSERT INTO meses (key, label, short_label, hidden, sort_order) VALUES
  ('mar', 'MARZO',      'MAR', FALSE, 0),
  ('abr', 'ABRIL',      'ABR', FALSE, 1),
  ('may', 'MAYO',       'MAY', FALSE, 2),
  ('jun', 'JUNIO',      'JUN', FALSE, 3),
  ('jul', 'JULIO',      'JUL', FALSE, 4),
  ('ago', 'AGOSTO',     'AGO', FALSE, 5),
  ('sep', 'SEPTIEMBRE', 'SEP', FALSE, 6),
  ('oct', 'OCTUBRE',    'OCT', FALSE, 7),
  ('nov', 'NOVIEMBRE',  'NOV', FALSE, 8),
  ('dic', 'DICIEMBRE',  'DIC', FALSE, 9)
ON CONFLICT (key) DO NOTHING;
