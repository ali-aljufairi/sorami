package placement

import (
	"encoding/json"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	errNoQuestions = errors.New("no level test questions available")
	errNumber      = errors.New("answer the current question")
	errChoice      = errors.New("invalid choice")
)

const resumeFor = 7 * 24 * time.Hour

type test struct {
	ID         int64
	UserID     int64
	StartedAt  time.Time
	FinishedAt *time.Time
	Level      *int
	Skills     []SkillResult `gorm:"serializer:json"`
}

func (test) TableName() string { return "placement_tests" }

type answer struct {
	TestID        int64
	Number        int
	QuestionID    int64
	Skill         Skill
	Level         int
	Question      Question `gorm:"serializer:json"`
	CorrectChoice int
	Choice        *int
	AnsweredAt    *time.Time
}

func (answer) TableName() string { return "placement_answers" }

type Missed struct {
	Question
	Skill   Skill `json:"skill"`
	Correct int   `json:"correct"`
	Choice  *int  `json:"choice"`
}

type Result struct {
	Level      int           `json:"level"`
	FinishedAt time.Time     `json:"finished_at"`
	Skills     []SkillResult `json:"skills"`
	Missed     []Missed      `json:"missed"`
}

type State struct {
	ID       int64     `json:"id"`
	Number   int       `json:"number"`
	Total    int       `json:"total"`
	Question *Question `json:"question,omitempty"`
	Result   *Result   `json:"result,omitempty"`
}

type Active struct {
	ID     int64 `json:"id"`
	Number int   `json:"number"`
	Total  int   `json:"total"`
}

type PastResult struct {
	ID         int64     `json:"id"`
	Level      int       `json:"level"`
	FinishedAt time.Time `json:"finished_at"`
}

type Overview struct {
	Active  *Active      `json:"active"`
	Results []PastResult `json:"results"`
}

type Submission struct {
	Number int  `json:"number"`
	Choice *int `json:"choice"`
	Unsure bool `json:"unsure"`
}

func load(db *gorm.DB, userID, testID int64) (test, []answer, error) {
	var found test
	var answers []answer
	if err := db.Where("id = ? AND user_id = ?", testID, userID).Take(&found).Error; err != nil {
		return found, nil, err
	}
	err := db.Where("test_id = ?", testID).Order("number").Find(&answers).Error
	return found, answers, err
}

func describe(found test, answers []answer) *State {
	state := &State{ID: found.ID, Number: len(answers), Total: maxQuestions}
	if found.FinishedAt == nil {
		state.Question = &answers[len(answers)-1].Question
		return state
	}
	result := &Result{Level: *found.Level, FinishedAt: *found.FinishedAt, Skills: found.Skills, Missed: []Missed{}}
	for _, a := range answers {
		if a.Choice == nil || *a.Choice != a.CorrectChoice {
			result.Missed = append(result.Missed, Missed{a.Question, a.Skill, a.CorrectChoice, a.Choice})
		}
	}
	state.Result = result
	return state
}

func ask(tx *gorm.DB, found test, answers []answer) (answer, error) {
	asked := make([]Question, len(answers))
	for i, a := range answers {
		asked[i] = a.Question
	}
	skill := skillOrder[len(answers)%len(skillOrder)]
	next, err := pickNearest(tx, found.UserID, found.ID, skill, nextLevel(marksOf(answers)), asked)
	if err != nil {
		return answer{}, err
	}
	row := answer{
		TestID: found.ID, Number: len(answers) + 1, QuestionID: next.ID, Skill: next.Skill,
		Level: next.Level, Question: next.Question, CorrectChoice: next.Correct,
	}
	return row, tx.Create(&row).Error
}

func marksOf(answers []answer) []mark {
	marks := make([]mark, len(answers))
	for i, a := range answers {
		marks[i] = mark{a.Skill, a.Level, a.Choice != nil && *a.Choice == a.CorrectChoice, a.Choice == nil}
	}
	return marks
}

func start(db *gorm.DB, userID int64) (*State, error) {
	var state *State
	err := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("DELETE FROM placement_tests WHERE user_id = ? AND finished_at IS NULL AND started_at < ?",
			userID, time.Now().Add(-resumeFor)).Error; err != nil {
			return err
		}
		if err := tx.Exec(`INSERT INTO placement_tests (user_id) VALUES (?)
            ON CONFLICT (user_id) WHERE finished_at IS NULL DO NOTHING`, userID).Error; err != nil {
			return err
		}
		var found test
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("user_id = ? AND finished_at IS NULL", userID).Take(&found).Error; err != nil {
			return err
		}
		found, answers, err := load(tx, userID, found.ID)
		if err != nil {
			return err
		}
		if len(answers) == 0 {
			first, err := ask(tx, found, nil)
			if err != nil {
				return err
			}
			answers = append(answers, first)
		}
		state = describe(found, answers)
		return nil
	})
	return state, err
}

func submit(db *gorm.DB, userID, testID int64, input Submission) (*State, error) {
	var state *State
	err := db.Transaction(func(tx *gorm.DB) error {
		var locked test
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND user_id = ?", testID, userID).Take(&locked).Error; err != nil {
			return err
		}
		found, answers, err := load(tx, userID, testID)
		if err != nil {
			return err
		}
		if input.Number < 1 || input.Number > len(answers) {
			return errNumber
		}
		current := &answers[input.Number-1]
		if input.Unsure == (input.Choice != nil) ||
			input.Choice != nil && (*input.Choice < 0 || *input.Choice >= len(current.Question.Choices)) {
			return errChoice
		}
		if current.AnsweredAt != nil {
			state = describe(found, answers)
			return nil
		}
		now := time.Now().UTC()
		current.Choice, current.AnsweredAt = input.Choice, &now
		if err := tx.Model(&answer{}).Where("test_id = ? AND number = ?", testID, input.Number).
			Updates(map[string]any{"choice": input.Choice, "answered_at": now}).Error; err != nil {
			return err
		}
		if marks := marksOf(answers); finished(marks) {
			level, results := score(marks)
			encoded, err := json.Marshal(results)
			if err != nil {
				return err
			}
			if err := tx.Model(&test{}).Where("id = ?", testID).Updates(map[string]any{
				"finished_at": now, "level": level, "skills": gorm.Expr("CAST(? AS jsonb)", string(encoded)),
			}).Error; err != nil {
				return err
			}
			found.FinishedAt, found.Level, found.Skills = &now, &level, results
		} else {
			next, err := ask(tx, found, answers)
			if err != nil {
				return err
			}
			answers = append(answers, next)
		}
		state = describe(found, answers)
		return nil
	})
	return state, err
}

func read(db *gorm.DB, userID, testID int64) (*State, error) {
	found, answers, err := load(db, userID, testID)
	if err != nil {
		return nil, err
	}
	return describe(found, answers), nil
}

func overview(db *gorm.DB, userID int64) (*Overview, error) {
	out := &Overview{Results: []PastResult{}}
	err := db.Raw(`SELECT t.id, count(a.number) AS number, CAST(? AS int) AS total
        FROM placement_tests t JOIN placement_answers a ON a.test_id = t.id
        WHERE t.user_id = ? AND t.finished_at IS NULL AND t.started_at >= ?
        GROUP BY t.id`, maxQuestions, userID, time.Now().Add(-resumeFor)).Scan(&out.Active).Error
	if err != nil {
		return nil, err
	}
	err = db.Table("placement_tests").Select("id, level, finished_at").
		Where("user_id = ? AND finished_at IS NOT NULL", userID).
		Order("finished_at DESC, id DESC").Limit(50).Find(&out.Results).Error
	return out, err
}
