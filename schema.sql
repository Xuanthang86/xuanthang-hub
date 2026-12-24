-- D1 Schema for xuanthang.io.vn (Full CMS + CRM + RBAC + Audit Logs)
-- Synced with migrations/0001_init.sql and migrations/0002_crm_rbac.sql

CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (length(name) <= 120),
  contact TEXT NOT NULL CHECK (length(contact) <= 160),
  phone TEXT NOT NULL DEFAULT '' CHECK (length(phone) <= 40),
  zalo TEXT NOT NULL DEFAULT '' CHECK (length(zalo) <= 40),
  email TEXT NOT NULL DEFAULT '' CHECK (length(email) <= 160),
  customer_type TEXT NOT NULL DEFAULT '' CHECK (length(customer_type) <= 60),
  industry TEXT NOT NULL DEFAULT '' CHECK (length(industry) <= 120),
  pick TEXT NOT NULL DEFAULT '' CHECK (length(pick) <= 160),
  budget TEXT NOT NULL DEFAULT '' CHECK (length(budget) <= 80),
  timeline TEXT NOT NULL DEFAULT '' CHECK (length(timeline) <= 80),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 1500),
  consent INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Mới' CHECK (
    status IN (
      'Mới',
      'Đã tiếp nhận',
      'Đang tư vấn',
      'Đang khảo sát',
      'Đã báo giá',
      'Đang thương lượng',
      'Chốt',
      'Không tiếp tục',
      'Lưu trữ'
    )
  ),
  memo TEXT NOT NULL DEFAULT '' CHECK (length(memo) <= 1500),
  assigned_to TEXT NOT NULL DEFAULT '' CHECK (length(assigned_to) <= 80),
  source TEXT NOT NULL DEFAULT 'website' CHECK (length(source) <= 60),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created DESC);
CREATE INDEX IF NOT EXISTS idx_leads_contact ON leads(contact);

CREATE TABLE IF NOT EXISTS lead_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  user_id INTEGER,
  author TEXT NOT NULL,
  content TEXT NOT NULL CHECK (length(content) <= 1500),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lead_notes_lead ON lead_notes(lead_id, created DESC);

CREATE TABLE IF NOT EXISTS lead_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  actor TEXT NOT NULL,
  from_status TEXT NOT NULL DEFAULT '',
  to_status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lead_history_lead ON lead_history(lead_id, created DESC);

CREATE TABLE IF NOT EXISTS content (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Chung',
  alt TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT 'image/jpeg',
  size INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_media_category ON media(category);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE CHECK (length(username) >= 3 AND length(username) <= 60),
  display_name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'content_manager' CHECK (
    role IN ('super_admin', 'admin', 'content_manager', 'sales')
  ),
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  last_login TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  username TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created DESC);

CREATE TABLE IF NOT EXISTS hits (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_hits_expires ON hits(expires_at);

-- Synced with migrations/0003_analytics.sql (first-party privacy-safe analytics)
CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'pageview',
      'service_view',
      'solution_view',
      'plan_view',
      'project_view',
      'post_view',
      'cta_click',
      'form_start',
      'form_submit'
    )
  ),
  path TEXT NOT NULL CHECK (length(path) <= 200),
  label TEXT NOT NULL DEFAULT '' CHECK (length(label) <= 100),
  referrer_domain TEXT NOT NULL DEFAULT '' CHECK (length(referrer_domain) <= 120),
  source TEXT NOT NULL DEFAULT 'direct' CHECK (
    source IN ('direct', 'organic', 'facebook', 'zalo', 'social', 'referral', 'unknown')
  ),
  device TEXT NOT NULL DEFAULT 'desktop' CHECK (device IN ('desktop', 'tablet', 'mobile')),
  session_id TEXT NOT NULL CHECK (length(session_id) <= 64),
  visitor_id TEXT NOT NULL CHECK (length(visitor_id) <= 64),
  is_landing INTEGER NOT NULL DEFAULT 0,
  day TEXT NOT NULL CHECK (length(day) = 10),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_analytics_day_type ON analytics_events(day, event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_session_day ON analytics_events(session_id, day);
CREATE INDEX IF NOT EXISTS idx_analytics_path_day ON analytics_events(path, day);
CREATE INDEX IF NOT EXISTS idx_analytics_source_day ON analytics_events(source, day);
CREATE INDEX IF NOT EXISTS idx_analytics_device_day ON analytics_events(device, day);
