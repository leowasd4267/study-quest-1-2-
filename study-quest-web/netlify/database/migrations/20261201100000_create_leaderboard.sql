CREATE TABLE leaderboard_entries (
  id BIGSERIAL PRIMARY KEY,
  nickname VARCHAR(15) NOT NULL CHECK (char_length(nickname) BETWEEN 1 AND 15),
  subject VARCHAR(12) NOT NULL CHECK (subject IN ('science', 'social')),
  level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 3),
  score SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 20),
  seconds INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX leaderboard_stage_rank_idx
ON leaderboard_entries (subject, level, score DESC, seconds ASC, created_at ASC);
