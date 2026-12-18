CREATE TABLE IF NOT EXISTS seasons (
  id TEXT PRIMARY KEY,
  league TEXT NOT NULL,
  label TEXT NOT NULL,
  short_label TEXT NOT NULL,
  has_defensive_stats BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS players (
  season_id TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  web_name TEXT,
  team TEXT NOT NULL,
  position TEXT NOT NULL,
  age INTEGER,
  photo_url TEXT,
  source TEXT,
  PRIMARY KEY (season_id, player_id)
);

CREATE TABLE IF NOT EXISTS player_season_stats (
  season_id TEXT NOT NULL,
  player_id INTEGER NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 0,
  starts INTEGER,
  goals INTEGER NOT NULL DEFAULT 0,
  assists INTEGER NOT NULL DEFAULT 0,
  xg DOUBLE PRECISION NOT NULL DEFAULT 0,
  xa DOUBLE PRECISION NOT NULL DEFAULT 0,
  xgi DOUBLE PRECISION NOT NULL DEFAULT 0,
  clean_sheets INTEGER NOT NULL DEFAULT 0,
  per90 JSONB NOT NULL DEFAULT '{}'::jsonb,
  percentiles JSONB,
  role_metrics JSONB,
  PRIMARY KEY (season_id, player_id),
  FOREIGN KEY (season_id, player_id) REFERENCES players(season_id, player_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS player_similarities (
  season_id TEXT NOT NULL,
  player_id INTEGER NOT NULL,
  similar_player_id INTEGER NOT NULL,
  similarity DOUBLE PRECISION NOT NULL,
  rank INTEGER NOT NULL,
  PRIMARY KEY (season_id, player_id, similar_player_id),
  FOREIGN KEY (season_id, player_id) REFERENCES players(season_id, player_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_players_season_team ON players(season_id, team);
CREATE INDEX IF NOT EXISTS idx_players_season_pos ON players(season_id, position);
CREATE INDEX IF NOT EXISTS idx_stats_season_minutes ON player_season_stats(season_id, minutes);