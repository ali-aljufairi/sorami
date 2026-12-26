package clips

import (
	"fmt"
	"strings"
	"testing"
)

func TestLearnersChooseShowsAndHideClips(t *testing.T) {
	db := database(t)
	a := app(db)
	id, token := link(t, a, "Home")
	frieren, gintama := strings.Repeat("a", 32), strings.Repeat("b", 32)
	clip := good()
	clip.Series, clip.ShowID, clip.Transcribed, clip.Checked = "Frieren", &frieren, true, true
	list := fmt.Sprintf(`{"shows":[{"id":%q,"title":"Frieren","episodes":28,"selected":false},{"id":%q,"title":"Gintama","episodes":12,"selected":true}]}`, frieren, gintama)
	count := func(want float64) {
		t.Helper()
		if _, out := call(t, a, "GET", "/library", "", ""); out["total"] != want || out["pending"] != float64(0) {
			t.Fatalf("library should hold %v clips: %v", want, out)
		}
	}

	if status, out := call(t, a, "POST", "/sync", token, payload(t, true, clip)); status != 200 {
		t.Fatalf("sync: %d %v", status, out)
	}
	count(1)
	if status, _ := call(t, a, "POST", "/shows", "", list); status != 401 {
		t.Fatalf("missing token: %d", status)
	}
	for _, bad := range []string{`{}`, `{"shows":[{"id":"x","title":"A","episodes":1}]}`, `{"shows":[{"id":"` + frieren + `","title":"<b>","episodes":1}]}`} {
		if status, _ := call(t, a, "POST", "/shows", token, bad); status != 400 {
			t.Fatalf("accepted %s: %d", bad, status)
		}
	}
	status, out := call(t, a, "POST", "/shows", token, list)
	if status != 200 || fmt.Sprint(out["selected"]) != "["+frieren+"]" || out["cloud"] != false {
		t.Fatalf("only the show with clips should start chosen: %d %v", status, out)
	}

	path := func(show string) string { return fmt.Sprintf("/shows/%d/%s", int(id), show) }
	if status, _ := call(t, a, "PUT", path(gintama), "", `{"selected":true}`, "Account", "second"); status != 404 {
		t.Fatalf("another learner chose a show: %d", status)
	}
	if _, out := call(t, a, "GET", "/shows", "", "", "Account", "second"); len(out["shows"].([]any)) != 0 {
		t.Fatalf("another learner sees the shows: %v", out)
	}
	if status, _ := call(t, a, "PUT", path(gintama), "", `{}`); status != 400 {
		t.Fatalf("a choice needs a value: %d", status)
	}
	if status, _ := call(t, a, "PUT", path(gintama), "", `{"selected":true}`); status != 200 {
		t.Fatalf("choose a show: %d", status)
	}
	if status, _ := call(t, a, "PUT", path(frieren), "", `{"selected":false}`); status != 200 {
		t.Fatalf("turn off a show: %d", status)
	}
	count(0)
	_, out = call(t, a, "POST", "/shows", token, list)
	if fmt.Sprint(out["selected"]) != "["+gintama+"]" {
		t.Fatalf("a later sync changed the learner's choice: %v", out)
	}
	call(t, a, "PUT", path(frieren), "", `{"selected":true}`)
	count(1)

	var clipID int
	db.Raw("SELECT id FROM media_clips").Scan(&clipID)
	hide := fmt.Sprintf("/clips/%d/hidden", clipID)
	if status, _ := call(t, a, "PUT", hide, "", "", "Account", "second"); status != 404 {
		t.Fatalf("another learner hid a clip: %d", status)
	}
	if status, _ := call(t, a, "PUT", hide, "", ""); status != 200 {
		t.Fatalf("hide a clip: %d", status)
	}
	db.Exec("UPDATE media_links SET last_sync_at = NULL")
	if status, _ := call(t, a, "POST", "/sync", token, payload(t, true, clip)); status != 200 {
		t.Fatalf("second sync: %d", status)
	}
	count(0)
	_, out = call(t, a, "GET", "/shows", "", "")
	if first := out["shows"].([]any)[0].(map[string]any); first["title"] != "Frieren" || first["clips"] != float64(0) || first["selected"] != true {
		t.Fatalf("shows: %v", out)
	}
	_, out = call(t, a, "POST", "/shows", token, fmt.Sprintf(`{"shows":[{"id":%q,"title":"Gintama","episodes":13}]}`, gintama))
	if _, listed := call(t, a, "GET", "/shows", "", ""); len(listed["shows"].([]any)) != 1 || fmt.Sprint(out["selected"]) != "["+gintama+"]" {
		t.Fatalf("a show that left the server stayed: %v", listed)
	}
}

func TestCheckedLinesArePublishedWithoutReplacingCorrections(t *testing.T) {
	db := database(t)
	a := app(db)
	_, token := link(t, a, "Home")
	clip := good()
	clip.Transcribed, clip.Japanese = true, "真実はいつもひとつ！"
	send := func() {
		t.Helper()
		db.Exec("UPDATE media_links SET last_sync_at = NULL")
		if status, out := call(t, a, "POST", "/sync", token, payload(t, true, clip)); status != 200 {
			t.Fatalf("sync: %d %v", status, out)
		}
	}
	published := func() string {
		var line string
		db.Raw("SELECT japanese_text FROM quiz_clips").Scan(&line)
		return line
	}
	send()
	if published() != "" {
		t.Fatal("an unchecked line reached the quiz")
	}
	clip.Checked = true
	send()
	if published() != clip.Japanese {
		t.Fatalf("a checked line is missing: %q", published())
	}
	db.Exec("UPDATE media_clips SET reviewed_japanese = '直した。'")
	send()
	if published() != "直した。" {
		t.Fatalf("a sync replaced a correction: %q", published())
	}
	clip.Japanese = "新しい行です。"
	send()
	if published() != clip.Japanese {
		t.Fatalf("a changed line kept the old correction: %q", published())
	}
}
