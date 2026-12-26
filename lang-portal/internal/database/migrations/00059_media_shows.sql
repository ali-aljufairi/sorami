-- +goose Up
CREATE TABLE media_shows (
    link_id INT NOT NULL REFERENCES media_links (id) ON DELETE CASCADE,
    show_id TEXT NOT NULL CHECK (show_id ~ '^[a-f0-9]{32}$'),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
    episodes INT NOT NULL CHECK (episodes > 0),
    selected BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (link_id, show_id)
);

ALTER TABLE media_clips
    ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN show_id TEXT CHECK (show_id ~ '^[a-f0-9]{32}$');

-- A learner hides a clip by hand, or a whole show by not choosing it. Both keep
-- the clip and its reviews, so choosing the show again brings them back.
CREATE VIEW hidden_clips AS
SELECT c.id FROM media_clips c
LEFT JOIN media_shows s ON s.link_id = c.link_id AND s.show_id = c.show_id
WHERE c.hidden OR NOT COALESCE(s.selected, TRUE);

CREATE OR REPLACE VIEW quiz_clips AS
SELECT id, user_id, source, transcribed, series_title, item_title, season_number,
       episode_number, start_ms, end_ms, media_url,
       CASE WHEN transcribed THEN reviewed_japanese ELSE japanese_text END AS japanese_text,
       CASE WHEN transcribed THEN reviewed_english ELSE english_text END AS english_text
FROM media_clips
WHERE (NOT transcribed OR reviewed_japanese IS NOT NULL)
    AND id NOT IN (SELECT id FROM hidden_clips);

-- +goose Down
CREATE OR REPLACE VIEW quiz_clips AS
SELECT id, user_id, source, transcribed, series_title, item_title, season_number,
       episode_number, start_ms, end_ms, media_url,
       CASE WHEN transcribed THEN reviewed_japanese ELSE japanese_text END AS japanese_text,
       CASE WHEN transcribed THEN reviewed_english ELSE english_text END AS english_text
FROM media_clips
WHERE NOT transcribed OR reviewed_japanese IS NOT NULL;
DROP VIEW hidden_clips;
ALTER TABLE media_clips DROP COLUMN hidden, DROP COLUMN show_id;
DROP TABLE media_shows;
