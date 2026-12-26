package placement

import (
	"math"
	"math/rand/v2"
	"testing"
)

type learner struct {
	ability map[Skill]float64
	unsure  float64
	guesses bool
}

func evenly(ability, unsure float64) learner {
	l := learner{ability: map[Skill]float64{}, unsure: unsure}
	for _, skill := range skills {
		l.ability[skill] = ability
	}
	return l
}

func (l learner) answers(rng *rand.Rand, skill Skill, level int) mark {
	if !l.guesses {
		difficulty := float64(rank(level)) + rng.NormFloat64()*0.6
		if rng.Float64() < 1/(1+math.Exp(-1.7*(l.ability[skill]-difficulty)-1)) {
			return mark{skill, level, rng.Float64() < 0.95, false}
		}
		if rng.Float64() < l.unsure {
			return mark{skill, level, false, true}
		}
	}
	return mark{skill, level, rng.Float64() < 0.25, false}
}

type outcome struct {
	exact, near, questions float64
	levels                 [6]int
	standings              map[Skill]map[Standing]float64
}

const runs = 4000

func simulate(l learner, want int) outcome {
	rng := rand.New(rand.NewPCG(2026, uint64(want)))
	out := outcome{standings: map[Skill]map[Standing]float64{}}
	for _, skill := range skills {
		out.standings[skill] = map[Standing]float64{}
	}
	for range runs {
		var marks []mark
		for !finished(marks) {
			skill := skillOrder[len(marks)%len(skillOrder)]
			level := nextLevel(marks)
			marks = append(marks, l.answers(rng, skill, level))
		}
		level, results := score(marks)
		off := rank(level) - want
		if off == 0 {
			out.exact += 1.0 / runs
		}
		if off >= -1 && off <= 1 {
			out.near += 1.0 / runs
		}
		out.levels[rank(level)]++
		out.questions += float64(len(marks)) / runs
		for _, r := range results {
			out.standings[r.Skill][r.Standing] += 1.0 / runs
		}
	}
	return out
}

func TestEstimatesEachLevel(t *testing.T) {
	for _, unsure := range []float64{0, 0.5, 1} {
		for want := 1; want <= 5; want++ {
			out := simulate(evenly(float64(want), unsure), want)
			t.Logf("rank %d unsure %.1f: exact %.3f near %.3f questions %.1f %v", want, unsure, out.exact, out.near, out.questions, out.levels)
			if out.exact < 0.65 || out.near < 0.98 {
				t.Errorf("rank %d with unsure rate %.1f: exact %.3f, within one level %.3f", want, unsure, out.exact, out.near)
			}
			if out.questions < minQuestions || out.questions > maxQuestions {
				t.Errorf("rank %d took %.1f questions", want, out.questions)
			}
		}
	}
}

func TestBeginnersAndGuessersStartWithTheBasics(t *testing.T) {
	for name, l := range map[string]learner{
		"beginner who says so": evenly(-3, 1),
		"beginner who guesses": evenly(-3, 0),
		"random guesser":       {guesses: true},
	} {
		out := simulate(l, 0)
		t.Logf("%s: basics %.4f, questions %.1f %v", name, out.exact, out.questions, out.levels)
		if out.exact < 0.98 || out.questions > 15 {
			t.Errorf("%s: basics %.3f after %.1f questions", name, out.exact, out.questions)
		}
	}
}

func TestMixedSkills(t *testing.T) {
	for _, test := range []struct {
		skill         Skill
		others, level float64
		standing      Standing
		caught        float64
	}{
		{Kanji, 3, 1, Weak, 0.45},
		{Kanji, 2, 4, Strong, 0.45},
		{Reading, 4, 2, Weak, 0.4},
		{Grammar, 4, 2, Weak, 0.45},
	} {
		l := evenly(test.others, 0.5)
		l.ability[test.skill] = test.level
		out := simulate(l, int(test.others))
		opposite := map[Standing]Standing{Weak: Strong, Strong: Weak}[test.standing]
		t.Logf("%s %.0f others %.0f: exact %.3f near %.3f caught %.3f opposite %.4f %v", test.skill, test.level, test.others, out.exact, out.near, out.standings[test.skill][test.standing], out.standings[test.skill][opposite], out.levels)
		if out.near < 0.95 || out.standings[test.skill][test.standing] < test.caught || out.standings[test.skill][opposite] > 0.01 {
			t.Errorf("%s at rank %.0f with other skills at %.0f: near %.3f, standings %v", test.skill, test.level, test.others, out.near, out.standings[test.skill])
		}
	}
}

func TestBetweenLevels(t *testing.T) {
	for lower := 1; lower <= 4; lower++ {
		out := simulate(evenly(float64(lower)+0.5, 0.5), lower)
		either := float64(out.levels[lower]+out.levels[lower+1]) / runs
		t.Logf("between rank %d and %d: either %.3f %v", lower, lower+1, either, out.levels)
		if either < 0.95 {
			t.Errorf("between ranks %d and %d: %v", lower, lower+1, out.levels)
		}
	}
}

func TestScoringIsDeterministicAndOrderFree(t *testing.T) {
	marks := []mark{{Vocabulary, 5, true, false}, {Kanji, 4, true, false}, {Grammar, 3, false, true}, {Reading, 3, false, false}}
	reversed := []mark{marks[3], marks[2], marks[1], marks[0]}
	level, results := score(marks)
	again, same := score(reversed)
	if level != again || len(results) != len(skills) || results[2] != same[2] {
		t.Fatalf("scores differ: %d %v and %d %v", level, results, again, same)
	}
	for i := range marks {
		if better := slicesWith(marks, i); rank(first(score(better))) < rank(level) {
			t.Fatalf("a correct answer to question %d lowered the level", i+1)
		}
	}
}

func slicesWith(marks []mark, i int) []mark {
	changed := append([]mark{}, marks...)
	changed[i].Correct, changed[i].Unsure = true, false
	return changed
}

func first(level int, _ []SkillResult) int { return level }
