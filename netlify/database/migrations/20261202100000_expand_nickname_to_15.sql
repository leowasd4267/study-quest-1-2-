ALTER TABLE leaderboard_entries
  ALTER COLUMN nickname TYPE VARCHAR(15);

ALTER TABLE leaderboard_entries
  DROP CONSTRAINT IF EXISTS leaderboard_entries_nickname_check;

ALTER TABLE leaderboard_entries
  ADD CONSTRAINT leaderboard_entries_nickname_check
  CHECK (char_length(nickname) BETWEEN 1 AND 15);
