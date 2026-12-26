package server

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"sync"
	"testing"

	"lang-portal/internal/testdb"

	"github.com/golang-jwt/jwt/v5"
)

type levelTest struct {
	ID       int64 `json:"id"`
	Number   int   `json:"number"`
	Total    int   `json:"total"`
	Question *struct {
		Prompt  string   `json:"prompt"`
		Target  string   `json:"target"`
		Passage string   `json:"passage"`
		Choices []string `json:"choices"`
	} `json:"question"`
	Result *struct {
		Level  int              `json:"level"`
		Skills []map[string]any `json:"skills"`
		Missed []struct {
			Prompt  string   `json:"prompt"`
			Choices []string `json:"choices"`
			Correct int      `json:"correct"`
			Choice  *int     `json:"choice"`
		} `json:"missed"`
	} `json:"result"`
}

func newLevelTestFixture(t *testing.T) accessFixture {
	t.Helper()
	schema := "placement_" + strings.ToLower(rand.Text())
	db := testdb.Open(t, "CREATE SCHEMA "+schema+"; SET search_path = "+schema+", pg_catalog;")
	t.Cleanup(func() {
		if err := db.Exec("DROP SCHEMA " + schema + " CASCADE").Error; err != nil {
			t.Error(err)
		}
	})
	migration, err := os.ReadFile("../database/migrations/00058_placement_tests.sql")
	if err != nil {
		t.Fatal(err)
	}
	up, _, _ := strings.Cut(string(migration), "-- +goose Down")
	for _, statement := range []string{
		`CREATE TABLE users(id BIGINT PRIMARY KEY, clerk_id TEXT UNIQUE);
         INSERT INTO users VALUES (11,'user_one'), (22,'user_two');
         CREATE TABLE jlpt_questions(id BIGSERIAL PRIMARY KEY, level INT, tag TEXT, raw_data JSONB);
         CREATE TABLE jlpt_word_questions(question_id BIGINT, question_type TEXT, question_text TEXT, question_html TEXT, answers JSONB, correct_answer_index INT);
         CREATE TABLE jlpt_grammar_questions(LIKE jlpt_word_questions);
         CREATE TABLE jlpt_reading_questions(LIKE jlpt_word_questions);`,
		up,
		`WITH added AS (
            INSERT INTO jlpt_questions(level, tag, raw_data)
            SELECT level, kind.tag, jsonb_build_object('general', jsonb_build_object('txt_read', '<p>本文' || kind.name || level || 'の' || n || '。</p>'))
            FROM generate_series(1,5) level, generate_series(1,30) n,
                (VALUES ('word','fill'),('word','kanji'),('grammar','grammar'),('read','read')) kind(tag,name)
            RETURNING id, tag
        ), word AS (
            INSERT INTO jlpt_word_questions
            SELECT id, CASE WHEN id % 2 = 0 THEN 'kanji_reading' ELSE 'context_fill_in' END,
                CASE WHEN id % 2 = 0 THEN 'これは語です' || id ELSE 'ことば' || id || 'を ________ 。' END,
                CASE WHEN id % 2 = 0 THEN 'これは<u>語</u>です' || id ELSE '' END,
                '["せいかい","ちがう","ほか","べつ"]', 0 FROM added WHERE tag = 'word'
        ), grammar AS (
            INSERT INTO jlpt_grammar_questions
            SELECT id, 'grammar_choice', 'ぶんぽう' || id || '（　　　）です', '', '["せいかい","ちがう","ほか","べつ"]', 0 FROM added WHERE tag = 'grammar'
        )
        INSERT INTO jlpt_reading_questions
        SELECT id, 'short_passage', 'ただしいのはどれか', '', '["せいかい","ちがう","ほか","べつ"]', 0 FROM added WHERE tag = 'read'`,
	} {
		if err := db.Exec(statement).Error; err != nil {
			t.Fatal(err)
		}
	}
	return signedAccessFixture(t, db)
}

func (f accessFixture) free(t *testing.T, subject string) string {
	return f.bearer(t, subject, jwt.MapClaims{"pla": "u:free"})
}

func (f accessFixture) levelTest(t *testing.T, auth, method, path, body string) levelTest {
	t.Helper()
	data := f.request(t, auth, method, "/level-test"+path, body, 200)
	var state levelTest
	if err := json.Unmarshal(data, &state); err != nil {
		t.Fatal(err)
	}
	if state.Question != nil {
		var raw struct {
			Question map[string]any `json:"question"`
		}
		if err := json.Unmarshal(data, &raw); err != nil {
			t.Fatal(err)
		}
		for key := range raw.Question {
			if !strings.Contains("prompt target passage choices", key) {
				t.Fatalf("the current question exposes %q: %s", key, data)
			}
		}
		for _, secret := range []string{"correct", "level", "skill", "weight", "result", "missed"} {
			if strings.Contains(string(data), `"`+secret) {
				t.Fatalf("an unfinished test exposes %q: %s", secret, data)
			}
		}
	}
	return state
}

func (f accessFixture) complete(t *testing.T, auth string, answer func(levelTest) string) levelTest {
	t.Helper()
	state := f.levelTest(t, auth, "POST", "/start", "")
	for state.Question != nil {
		if state.Number > state.Total {
			t.Fatalf("question %d of %d", state.Number, state.Total)
		}
		state = f.levelTest(t, auth, "POST", fmt.Sprintf("/%d/answers", state.ID), answer(state))
	}
	return state
}

func right(state levelTest) string {
	for i, choice := range state.Question.Choices {
		if choice == "せいかい" {
			return fmt.Sprintf(`{"number":%d,"choice":%d}`, state.Number, i)
		}
	}
	panic("missing correct choice")
}

func unsure(state levelTest) string {
	return fmt.Sprintf(`{"number":%d,"unsure":true}`, state.Number)
}

func (f accessFixture) count(t *testing.T, want int, query string) {
	t.Helper()
	var got int
	if err := f.db.Raw(query).Scan(&got).Error; err != nil {
		t.Fatal(err)
	}
	if got != want {
		t.Fatalf("%s returned %d, want %d", query, got, want)
	}
}

func TestLevelTestOnTheFreePlan(t *testing.T) {
	f := newLevelTestFixture(t)
	one, two := f.free(t, "user_one"), f.free(t, "user_two")

	empty := string(f.request(t, one, "GET", "/level-test", "", 200))
	if empty != `{"active":null,"results":[]}` {
		t.Fatalf("new learner overview: %s", empty)
	}
	f.request(t, "", "POST", "/level-test/start", "", 401)

	expert := f.complete(t, one, right)
	if expert.Result.Level != 1 || len(expert.Result.Missed) != 0 || len(expert.Result.Skills) != 4 {
		t.Fatalf("all correct: %+v", expert.Result)
	}
	beginner := f.complete(t, two, unsure)
	if beginner.Result.Level != 0 || len(beginner.Result.Missed) != 12 || beginner.Result.Missed[0].Choice != nil {
		t.Fatalf("all unsure: %+v", beginner.Result)
	}
	for _, missed := range beginner.Result.Missed {
		if missed.Choices[missed.Correct] != "せいかい" {
			t.Fatalf("missed question lost its answer: %+v", missed)
		}
	}
	for _, table := range []string{"progress", "review_items", "enhanced_study_sessions", "learning_activities", "user_settings"} {
		var exists bool
		if err := f.db.Raw("SELECT to_regclass(?) IS NOT NULL", table).Scan(&exists).Error; err != nil || exists {
			t.Fatalf("the fixture must leave out %s so that any write to it fails: %v", table, err)
		}
	}
}

func TestLevelTestOwnership(t *testing.T) {
	f := newLevelTestFixture(t)
	one, two := f.free(t, "user_one"), f.free(t, "user_two")
	state := f.levelTest(t, one, "POST", "/start", "")
	path := fmt.Sprintf("/level-test/%d", state.ID)
	f.request(t, two, "GET", path, "", 404)
	f.request(t, two, "POST", path+"/answers", right(state), 404)
	if other := f.levelTest(t, two, "POST", "/start", ""); other.ID == state.ID || other.Number != 1 {
		t.Fatalf("second learner received the first learner's test: %+v", other)
	}
	f.count(t, 0, "SELECT count(*) FROM placement_answers WHERE answered_at IS NOT NULL")
	finished := f.complete(t, one, right)
	f.request(t, two, "GET", fmt.Sprintf("/level-test/%d", finished.ID), "", 404)
	var overview struct {
		Active  *levelTest `json:"active"`
		Results []any      `json:"results"`
	}
	if err := json.Unmarshal(f.request(t, two, "GET", "/level-test", "", 200), &overview); err != nil {
		t.Fatal(err)
	}
	if len(overview.Results) != 0 || overview.Active == nil || overview.Active.Number != 1 {
		t.Fatalf("second learner overview: %+v", overview)
	}
}

func TestLevelTestResumeAndRepeatedAnswers(t *testing.T) {
	f := newLevelTestFixture(t)
	one := f.free(t, "user_one")
	first := f.levelTest(t, one, "POST", "/start", "")
	path := fmt.Sprintf("/%d/answers", first.ID)

	for _, body := range []string{`{}`, `{"number":1}`, `{"number":1,"choice":4}`, `{"number":1,"choice":-1}`, `{"number":1,"choice":0,"unsure":true}`, `[]`} {
		status := 400
		if body == `{}` {
			status = 409
		}
		f.request(t, one, "POST", "/level-test"+path, body, status)
	}
	f.request(t, one, "POST", "/level-test"+path, `{"number":2,"choice":0}`, 409)

	second := f.levelTest(t, one, "POST", path, right(first))
	for _, body := range []string{right(first), unsure(first)} {
		if again := f.levelTest(t, one, "POST", path, body); again.Number != 2 || again.Question.Prompt != second.Question.Prompt {
			t.Fatalf("a repeated answer moved the test: %+v", again)
		}
	}
	f.count(t, 1, "SELECT count(*) FROM placement_answers WHERE answered_at IS NOT NULL AND choice = correct_choice")
	f.count(t, 2, "SELECT count(*) FROM placement_answers")

	resumed := f.levelTest(t, one, "POST", "/start", "")
	if resumed.ID != first.ID || resumed.Number != 2 || resumed.Question.Prompt != second.Question.Prompt ||
		strings.Join(resumed.Question.Choices, "") != strings.Join(second.Question.Choices, "") {
		t.Fatalf("resumed a different question: %+v", resumed)
	}

	var group sync.WaitGroup
	for range 8 {
		group.Go(func() {
			f.levelTest(t, one, "POST", path, right(second))
			f.levelTest(t, one, "POST", "/start", "")
		})
	}
	group.Wait()
	f.count(t, 3, "SELECT count(*) FROM placement_answers")
	f.count(t, 1, "SELECT count(*) FROM placement_tests")

	done := f.complete(t, one, right)
	last := f.levelTest(t, one, "POST", path, fmt.Sprintf(`{"number":%d,"unsure":true}`, done.Number))
	if last.Result == nil || last.Result.Level != done.Result.Level || len(last.Result.Missed) != 0 {
		t.Fatalf("a repeated last answer changed the result: %+v", last.Result)
	}
	f.count(t, 1, "SELECT count(*) FROM placement_tests")
}

func TestLevelTestRetakesPreferUnseenQuestions(t *testing.T) {
	f := newLevelTestFixture(t)
	one := f.free(t, "user_one")
	for range 3 {
		f.complete(t, one, unsure)
	}
	f.count(t, 3, "SELECT count(*) FROM placement_tests WHERE finished_at IS NOT NULL")
	f.count(t, 0, "SELECT count(*) FROM (SELECT question_id FROM placement_answers GROUP BY question_id HAVING count(*) > 1) repeated")
	var overview struct {
		Active  any   `json:"active"`
		Results []any `json:"results"`
	}
	if err := json.Unmarshal(f.request(t, one, "GET", "/level-test", "", 200), &overview); err != nil {
		t.Fatal(err)
	}
	if overview.Active != nil || len(overview.Results) != 3 {
		t.Fatalf("overview after three tests: %+v", overview)
	}

	stale := f.levelTest(t, one, "POST", "/start", "")
	if err := f.db.Exec("UPDATE placement_tests SET started_at = now() - INTERVAL '8 days' WHERE id = ?", stale.ID).Error; err != nil {
		t.Fatal(err)
	}
	if fresh := f.levelTest(t, one, "POST", "/start", ""); fresh.ID == stale.ID || fresh.Number != 1 {
		t.Fatalf("resumed an expired test: %+v", fresh)
	}
}

func TestLevelTestWithAThinQuestionBank(t *testing.T) {
	f := newLevelTestFixture(t)
	one := f.free(t, "user_one")
	if err := f.db.Exec(`DELETE FROM jlpt_reading_questions; DELETE FROM jlpt_grammar_questions q USING jlpt_questions j
        WHERE j.id = q.question_id AND j.level <> 3`).Error; err != nil {
		t.Fatal(err)
	}
	if done := f.complete(t, one, right); done.Result.Level != 1 {
		t.Fatalf("thin bank result: %+v", done.Result)
	}
	if err := f.db.Exec("DELETE FROM jlpt_questions").Error; err != nil {
		t.Fatal(err)
	}
	f.request(t, one, "POST", "/level-test/start", "", 503)
	f.count(t, 1, "SELECT count(*) FROM placement_tests")
}

func TestLevelTestNeverChangesTheChosenLevel(t *testing.T) {
	f := newLevelTestFixture(t)
	one, two := f.free(t, "user_one"), f.free(t, "user_two")
	if err := f.db.Exec(`CREATE TABLE user_settings (
        user_id BIGINT PRIMARY KEY, hide_english BOOLEAN DEFAULT FALSE, srs_reset_at TIMESTAMPTZ,
        ui_language TEXT DEFAULT 'en', timezone TEXT DEFAULT 'UTC', daily_review_target INT DEFAULT 20,
        current_jlpt_level INT DEFAULT 5, jlpt_level_assessed_at TIMESTAMPTZ, jlpt_level_assessment_method TEXT,
        created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now())`).Error; err != nil {
		t.Fatal(err)
	}
	choose := func(level int) {
		f.request(t, one, "PUT", "/users/me/settings", fmt.Sprintf(`{"current_jlpt_level":%d}`, level), 200)
	}
	chosen := func(auth string, want int) {
		t.Helper()
		var settings struct {
			Level int `json:"current_jlpt_level"`
		}
		if err := json.Unmarshal(f.request(t, auth, "GET", "/users/me/settings", "", 200), &settings); err != nil {
			t.Fatal(err)
		}
		if settings.Level != want {
			t.Fatalf("level is N%d, want N%d", settings.Level, want)
		}
	}

	choose(4)
	state := f.levelTest(t, one, "POST", "/start", "")
	f.levelTest(t, one, "POST", fmt.Sprintf("/%d/answers", state.ID), right(state))
	chosen(one, 4)
	choose(2)
	if done := f.complete(t, one, right); done.Result.Level != 1 {
		t.Fatalf("suggested N%d", done.Result.Level)
	}
	chosen(one, 2)
	choose(3)
	if again := f.complete(t, one, unsure); again.Result.Level != 0 {
		t.Fatalf("suggested N%d", again.Result.Level)
	}
	chosen(one, 3)
	chosen(two, 5)
}
