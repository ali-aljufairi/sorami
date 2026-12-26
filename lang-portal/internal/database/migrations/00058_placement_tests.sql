-- +goose Up
CREATE TABLE IF NOT EXISTS placement_tests (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMPTZ,
    level SMALLINT CHECK (level BETWEEN 0 AND 5),
    skills JSONB,
    CHECK ((finished_at IS NULL) = (level IS NULL)),
    CHECK ((finished_at IS NULL) = (skills IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS placement_tests_active ON placement_tests (user_id) WHERE finished_at IS NULL;
CREATE INDEX IF NOT EXISTS placement_tests_history ON placement_tests (user_id, finished_at DESC);

CREATE TABLE IF NOT EXISTS placement_answers (
    test_id BIGINT NOT NULL REFERENCES placement_tests(id) ON DELETE CASCADE,
    number SMALLINT NOT NULL CHECK (number > 0),
    question_id BIGINT NOT NULL,
    skill TEXT NOT NULL CHECK (skill IN ('vocabulary', 'kanji', 'grammar', 'reading')),
    level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 5),
    question JSONB NOT NULL,
    correct_choice SMALLINT NOT NULL,
    choice SMALLINT,
    answered_at TIMESTAMPTZ,
    PRIMARY KEY (test_id, number),
    UNIQUE (test_id, question_id),
    CHECK (choice IS NULL OR answered_at IS NOT NULL)
);

-- +goose Down
DROP TABLE IF EXISTS placement_answers;
DROP TABLE IF EXISTS placement_tests;
