-- D1 Schema for xuanthang.io.vn
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (length(name) <= 120),
  contact TEXT NOT NULL CHECK (length(contact) <= 160),
  pick TEXT NOT NULL DEFAULT '' CHECK (length(pick) <= 160),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  status TEXT NOT NULL DEFAULT 'Mới' CHECK (status IN ('Mới', 'Đang tư vấn', 'Đã báo giá', 'Chốt', 'Lưu trữ')),
  memo TEXT NOT NULL DEFAULT '' CHECK (length(memo) <= 1000),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created DESC);

CREATE TABLE IF NOT EXISTS content (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hits (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_hits_expires ON hits(expires_at);
