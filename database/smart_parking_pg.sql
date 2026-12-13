-- Tabel status terkini 4 slot parkir
CREATE TABLE IF NOT EXISTS parking_slots (
  id SERIAL PRIMARY KEY,
  slot_code VARCHAR(10) NOT NULL UNIQUE,
  slot_name VARCHAR(30) NOT NULL,
  distance_cm NUMERIC(6, 2) NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'KOSONG' CHECK (status IN ('KOSONG', 'TERISI', 'INVALID')),
  threshold_cm NUMERIC(6, 2) NOT NULL DEFAULT 15.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel riwayat perubahan status & analisis jam ramai
CREATE TABLE IF NOT EXISTS parking_logs (
  id BIGSERIAL PRIMARY KEY,
  slot_code VARCHAR(10) NOT NULL,
  previous_status VARCHAR(10) NULL CHECK (previous_status IN ('KOSONG', 'TERISI', 'INVALID')),
  current_status VARCHAR(10) NOT NULL CHECK (current_status IN ('KOSONG', 'TERISI', 'INVALID')),
  distance_cm NUMERIC(6, 2) NULL,
  event_type VARCHAR(15) NOT NULL DEFAULT 'PERUBAHAN' CHECK (event_type IN ('MASUK', 'KELUAR', 'PERUBAHAN', 'TELEMETRI')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_parking_logs_created_at ON parking_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_parking_logs_status_time ON parking_logs (slot_code, current_status, created_at);

-- Data awal 4 slot parkir
INSERT INTO parking_slots (slot_code, slot_name, distance_cm, status, threshold_cm)
VALUES
  ('P1', 'Slot Parkir 1', 24.00, 'KOSONG', 15.00),
  ('P2', 'Slot Parkir 2', 23.50, 'KOSONG', 15.00),
  ('P3', 'Slot Parkir 3', 24.20, 'KOSONG', 15.00),
  ('P4', 'Slot Parkir 4', 22.80, 'KOSONG', 15.00)
ON CONFLICT (slot_code) DO UPDATE
SET slot_name = EXCLUDED.slot_name;