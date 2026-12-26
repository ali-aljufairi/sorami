package placement

import (
	"math"
	"slices"
)

type Skill string

const (
	Vocabulary Skill = "vocabulary"
	Kanji      Skill = "kanji"
	Grammar    Skill = "grammar"
	Reading    Skill = "reading"
)

var skills = []Skill{Vocabulary, Kanji, Grammar, Reading}

var skillOrder = []Skill{
	Vocabulary, Kanji, Grammar, Reading, Vocabulary, Kanji,
	Grammar, Vocabulary, Kanji, Grammar, Reading, Vocabulary,
}

const (
	minQuestions       = 20
	maxQuestions       = 24
	beginnerQuestions  = 12
	confident          = 0.9
	beginnerConfidence = 0.95
	standingMargin     = 1.3
	guessCredit        = 0.25
	basics             = 0
)

type Standing string

const (
	Strong Standing = "strong"
	Steady Standing = "steady"
	Weak   Standing = "weak"
)

type mark struct {
	Skill   Skill
	Level   int
	Correct bool
	Unsure  bool
}

func (m mark) credit() float64 {
	switch {
	case m.Unsure:
		return guessCredit
	case m.Correct:
		return 1
	default:
		return 0
	}
}

type SkillResult struct {
	Skill    Skill    `json:"skill"`
	Correct  int      `json:"correct"`
	Total    int      `json:"total"`
	Standing Standing `json:"standing"`
}

func rank(level int) int {
	if level == basics {
		return 0
	}
	return 6 - level
}

func chance(learner, question int) float64 {
	switch gap := learner - question; {
	case gap >= 2:
		return 0.94
	case gap == 1:
		return 0.90
	case gap == 0:
		return 0.75
	case gap == -1:
		return 0.49
	default:
		return 0.30
	}
}

func weights(marks []mark) [6]float64 {
	var w [6]float64
	total := 0.0
	for learner := range w {
		w[learner] = 1
		for _, m := range marks {
			p := chance(learner, rank(m.Level))
			w[learner] *= math.Pow(p, m.credit()) * math.Pow(1-p, 1-m.credit())
		}
		total += w[learner]
	}
	for i := range w {
		w[i] /= total
	}
	return w
}

func best(w [6]float64) int {
	return slices.Index(w[:], slices.Max(w[:]))
}

func nextLevel(marks []mark) int {
	if len(marks) < 2 {
		return 5 - len(marks)
	}
	w := weights(marks)
	first := best(w)
	w[first] = -1
	second := best(w)
	question, widest := 1, -1.0
	for q := 1; q <= 5; q++ {
		if gap := math.Abs(chance(first, q) - chance(second, q)); gap > widest+1e-9 {
			question, widest = q, gap
		}
	}
	return 6 - question
}

func finished(marks []mark) bool {
	if len(marks) >= maxQuestions {
		return true
	}
	w := weights(marks)
	return len(marks) >= minQuestions && slices.Max(w[:]) >= confident ||
		len(marks) >= beginnerQuestions && w[0] >= beginnerConfidence
}

func score(marks []mark) (int, []SkillResult) {
	learner := best(weights(marks))
	level := basics
	if learner > 0 {
		level = 6 - learner
	}
	results := make([]SkillResult, 0, len(skills))
	for _, skill := range skills {
		result, difference := SkillResult{Skill: skill, Standing: Steady}, 0.0
		spread := 0.0
		for _, m := range marks {
			if m.Skill != skill {
				continue
			}
			result.Total++
			p := chance(learner, rank(m.Level))
			difference += m.credit() - p
			spread += p * (1 - p)
			if m.Correct {
				result.Correct++
			}
		}
		margin := standingMargin * math.Sqrt(spread)
		switch {
		case difference >= margin:
			result.Standing = Strong
		case difference <= -margin:
			result.Standing = Weak
		}
		results = append(results, result)
	}
	return level, results
}
