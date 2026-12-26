package placement

import (
	"html"
	"math/rand/v2"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"
)

type Question struct {
	Prompt  string   `json:"prompt"`
	Target  string   `json:"target,omitempty"`
	Passage string   `json:"passage,omitempty"`
	Choices []string `json:"choices"`
}

type item struct {
	ID       int64
	Skill    Skill
	Level    int
	Question Question
	Correct  int
}

type candidate struct {
	ID      int64
	Text    string
	Markup  string
	Passage string
	Answers []string `gorm:"serializer:json"`
	Correct int
}

type source struct {
	table, tag, kind string
}

var sources = map[Skill]source{
	Vocabulary: {"jlpt_word_questions", "word", "context_fill_in"},
	Kanji:      {"jlpt_word_questions", "word", "kanji_reading"},
	Grammar:    {"jlpt_grammar_questions", "grammar", "grammar_choice"},
	Reading:    {"jlpt_reading_questions", "read", "short_passage"},
}

const (
	blank         = "＿＿＿＿"
	longestText   = 450
	candidatePool = 40
)

var (
	underlined  = regexp.MustCompile(`^(?:<p>)?([^<]*)<u>([^<]+)</u>([^<]*)(?:</p>)?$`)
	blanks      = regexp.MustCompile(`[_＿]{2,}|（[\s　]*）|\([\s　]*\)`)
	markers     = regexp.MustCompile(`[①-⑳★]`)
	lineBreaks  = regexp.MustCompile(`(?i)<br\s*/?\s*>|</(?:p|div|li)>`)
	tags        = regexp.MustCompile(`<[^>]*>`)
	spaces      = regexp.MustCompile(`[ \t\x{00A0}　]+`)
	emptyLines  = regexp.MustCompile(`\s*\n\s*`)
	japanese    = regexp.MustCompile(`[ぁ-ゖァ-ヺ一-龯]`)
	kanjiLetter = regexp.MustCompile(`[一-龯々]`)
	needsLayout = regexp.MustCompile(`(?i)<(?:img|table|u|audio|video|iframe)\b|underline`)
	needsLine   = regexp.MustCompile(`線|図|絵|写真|表の`)
	readingOpen = regexp.MustCompile(`(?i)<rt>`)
	readingEnd  = regexp.MustCompile(`(?i)</rt>`)
)

func plain(markup string) string {
	text := lineBreaks.ReplaceAllString(markup, "\n")
	text = readingOpen.ReplaceAllString(text, "（")
	text = readingEnd.ReplaceAllString(text, "）")
	text = html.UnescapeString(tags.ReplaceAllString(text, ""))
	text = spaces.ReplaceAllString(text, " ")
	text = strings.ReplaceAll(text, "（）", "")
	return strings.TrimSpace(emptyLines.ReplaceAllString(text, "\n"))
}

func (c candidate) question(skill Skill) (Question, bool) {
	var q Question
	if len(c.Answers) != 4 || c.Correct < 0 || c.Correct >= len(c.Answers) {
		return q, false
	}
	seen := map[string]bool{}
	for _, answer := range c.Answers {
		choice := plain(answer)
		if choice == "" || seen[choice] {
			return q, false
		}
		seen[choice] = true
		q.Choices = append(q.Choices, choice)
	}
	switch skill {
	case Kanji:
		parts := underlined.FindStringSubmatch(strings.TrimSpace(markers.ReplaceAllString(c.Markup, "")))
		if parts == nil {
			return q, false
		}
		q.Prompt, q.Target = plain(parts[1]+parts[2]+parts[3]), plain(parts[2])
		if strings.Count(q.Prompt, q.Target) != 1 || !kanjiLetter.MatchString(q.Target) || seen[q.Target] {
			return q, false
		}
	case Reading:
		q.Prompt, q.Passage = plain(c.Text), plain(c.Passage)
		if needsLayout.MatchString(c.Passage) || needsLine.MatchString(q.Prompt) ||
			!japanese.MatchString(q.Passage) || utf8.RuneCountInString(q.Passage) > longestText {
			return q, false
		}
	default:
		text := plain(blanks.ReplaceAllString(c.Text, " "+blank+" "))
		if len(blanks.FindAllStringIndex(text, -1)) != 1 {
			return q, false
		}
		q.Prompt = text
	}
	valid := japanese.MatchString(q.Prompt) && (skill == Reading || !markers.MatchString(q.Prompt))
	return q, valid
}

func (q Question) shuffled(correct int) (Question, int) {
	order := rand.Perm(len(q.Choices))
	choices := make([]string, len(order))
	for to, from := range order {
		choices[to] = q.Choices[from]
	}
	q.Choices = choices
	return q, slices.Index(order, correct)
}

func pick(db *gorm.DB, userID, testID int64, skill Skill, level int, asked []Question) (*item, error) {
	from := sources[skill]
	passage := "''"
	if skill == Reading {
		passage = "j.raw_data->'general'->>'txt_read'"
	}
	var candidates []candidate
	err := db.Raw(`WITH seen AS (
            SELECT a.question_id, max(t.started_at) AS at, bool_or(t.id = @test) AS now
            FROM placement_answers a JOIN placement_tests t ON t.id = a.test_id
            WHERE t.user_id = @user GROUP BY a.question_id
        ), picked AS (
            SELECT j.id, row_number() OVER (ORDER BY seen.at NULLS FIRST, random()) AS place
            FROM `+from.table+` q JOIN jlpt_questions j ON j.id = q.question_id
            LEFT JOIN seen ON seen.question_id = j.id
            WHERE j.tag = @tag AND j.level = @level AND q.question_type = @kind AND seen.now IS NOT TRUE
            ORDER BY place LIMIT @pool
        )
        SELECT j.id, COALESCE(q.question_text, '') AS text, COALESCE(q.question_html, '') AS markup,
            COALESCE(`+passage+`, '') AS passage, q.answers, q.correct_answer_index AS correct
        FROM picked JOIN jlpt_questions j ON j.id = picked.id JOIN `+from.table+` q ON q.question_id = j.id
        ORDER BY picked.place`, map[string]any{
		"test": testID, "user": userID, "tag": from.tag, "level": level, "kind": from.kind, "pool": candidatePool,
	}).Scan(&candidates).Error
	if err != nil {
		return nil, err
	}
	for _, c := range candidates {
		question, valid := c.question(skill)
		if !valid || slices.ContainsFunc(asked, func(q Question) bool {
			return q.Prompt == question.Prompt && q.Passage == question.Passage || question.Passage != "" && q.Passage == question.Passage
		}) {
			continue
		}
		if skill != Reading {
			var disputed bool
			err := db.Raw(`SELECT EXISTS (
                SELECT FROM `+from.table+` q JOIN jlpt_questions j ON j.id = q.question_id
                WHERE q.question_text = ? AND j.id <> ?
                AND (j.level <> ? OR (? AND q.answers->>q.correct_answer_index <> ?)))`,
				c.Text, c.ID, level, skill != Kanji, c.Answers[c.Correct]).Scan(&disputed).Error
			if err != nil {
				return nil, err
			}
			if disputed {
				continue
			}
		}
		question, correct := question.shuffled(c.Correct)
		return &item{ID: c.ID, Skill: skill, Level: level, Question: question, Correct: correct}, nil
	}
	return nil, nil
}

func pickNearest(db *gorm.DB, userID, testID int64, skill Skill, level int, asked []Question) (*item, error) {
	first := slices.Index(skills, skill)
	for turn := range skills {
		for _, step := range []int{0, 1, -1, 2, -2, 3, -3, 4, -4} {
			if near := level + step; near >= 1 && near <= 5 {
				found, err := pick(db, userID, testID, skills[(first+turn)%len(skills)], near, asked)
				if err != nil || found != nil {
					return found, err
				}
			}
		}
	}
	return nil, errNoQuestions
}
