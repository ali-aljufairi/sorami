package server

import (
	"encoding/json"
	"testing"

	"lang-portal/internal/testdb"

	"github.com/golang-jwt/jwt/v5"
)

func TestSavedChatsStayWithTheirLearner(t *testing.T) {
	db := testdb.Open(t, `
		CREATE TEMP TABLE users(id INT PRIMARY KEY, clerk_id TEXT UNIQUE);
		INSERT INTO users VALUES (11,'user_one'),(22,'user_two');
		CREATE TEMP TABLE chat_sessions(id BIGSERIAL PRIMARY KEY, user_id BIGINT, session_id TEXT UNIQUE,
			messages JSONB, skill_summary JSONB, model_used TEXT, prompt_used TEXT,
			started_at TIMESTAMPTZ DEFAULT now(), created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ);
	`)
	f := signedAccessFixture(t, db)
	first := f.bearer(t, "user_one", jwt.MapClaims{"pla": "u:pro"})
	second := f.bearer(t, "user_two", jwt.MapClaims{"pla": "u:pro"})
	chat := func(id, text string) string {
		return `{"session_id":"` + id + `","model_used":"gpt-6-luna","prompt_used":"mochi","messages":[{"id":"q0","role":"user","content":"` + text + `"}]}`
	}
	f.request(t, first, "POST", "/chat/sessions", chat("chat-one", "空"), 201)
	f.request(t, first, "POST", "/chat/sessions", chat("chat-two", "海"), 201)
	f.request(t, first, "POST", "/chat/sessions", chat("chat-one", "青い空"), 200)

	type saved struct {
		SessionID string `json:"session_id"`
		Messages  struct {
			Data []struct {
				Content string `json:"content"`
			} `json:"data"`
		} `json:"messages"`
	}
	var one saved
	if err := json.Unmarshal(f.request(t, first, "GET", "/chat/sessions/chat-one", "", 200), &one); err != nil {
		t.Fatal(err)
	}
	if one.SessionID != "chat-one" || len(one.Messages.Data) != 1 || one.Messages.Data[0].Content != "青い空" {
		t.Fatalf("saved chat was not updated: %+v", one)
	}
	var list []saved
	if err := json.Unmarshal(f.request(t, first, "GET", "/chat/sessions", "", 200), &list); err != nil {
		t.Fatal(err)
	}
	if len(list) != 2 || list[0].SessionID != "chat-one" {
		t.Fatalf("latest chat should be first: %+v", list)
	}
	f.request(t, second, "GET", "/chat/sessions/chat-one", "", 404)
	f.request(t, "", "GET", "/chat/sessions/chat-one", "", 401)
	f.request(t, second, "POST", "/chat/sessions", chat("chat-one", "stolen"), 500)
	if err := json.Unmarshal(f.request(t, first, "GET", "/chat/sessions/chat-one", "", 200), &one); err != nil {
		t.Fatal(err)
	}
	if one.Messages.Data[0].Content != "青い空" {
		t.Fatal("another learner changed the chat")
	}
}
