-- Additive Migration 0003: First-party privacy-safe Analytics events table
-- Separate from `hits` (rate limiting). Stores NO raw IP, NO PII, NO query strings.
-- Retention target: 180 days (pruned periodically by backend).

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
