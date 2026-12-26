# Level test

The level test suggests a JLPT level from up to 24 questions. It is an estimate, not an official JLPT score. It covers vocabulary, kanji, grammar and reading. It does not test listening, writing or speaking.

Signed-in learners on any plan can open `/study/level-test` on the website and in the mobile app. It is linked from Study, onboarding and the JLPT level in learning settings.

## Choosing a level

The result preselects the suggested level. The learner can save any level from N5 to N1 or keep their current one. Saving uses the existing settings request. The test itself never writes the learner's level, and a later test leaves a manual choice alone. It also leaves study sessions, review schedules, streaks, daily goals, Mochi points and trial limits untouched.

## API

| Request | Result |
| --- | --- |
| `GET /api/langportal/level-test` | The active test, if any, and up to 50 past results |
| `POST /api/langportal/level-test/start` | A new test, or the active one |
| `GET /api/langportal/level-test/:id` | The current question, or the result when finished |
| `POST /api/langportal/level-test/:id/answers` | Saves `{number, choice}` or `{number, unsure: true}` and returns the next state |

Before the end, a response contains only the question, its choices and its number. The answer, skill, level and running estimate stay on the server. Tests belong to one learner. A database index allows one active test each, and a row lock makes the first answer to a question final. An active test can be continued for seven days.

## Questions

The server draws from the existing JLPT question bank and stores a copy of each question with its shuffled choices. It never repeats a question in a test, prefers unseen questions in a retake, and uses the nearest level if a pool runs out.

The first question is N5 and the second is N4. Each later question uses the level that best separates the two most likely estimates. A full test has eight vocabulary, six kanji, six grammar and four reading questions. It can end after 20 when the leading estimate reaches 90%, or after 12 when "below N5" reaches 95%.

## Scoring

There are six estimates: below N5, then N5 to N1. They start equal. Each answer multiplies every estimate by the chance that such a learner would give that answer.

| Question compared with the learner | Chance of a correct answer |
| --- | --- |
| Two or more levels easier | 94% |
| One level easier | 90% |
| At their level | 75% |
| One level harder | 49% |
| Two or more levels harder | 30% |

The lowest chance stays above the 25% of a blind guess among four choices. "I don't know" counts as a quarter of a correct answer, the average value of a blind guess, so being honest costs nothing. The highest estimate is the result. Below N5 it reads "Start with the basics".

A skill is marked strong or weak when its score is more than 1.3 standard deviations from the score expected at the suggested level.

## Simulated accuracy

Each figure comes from 4,000 seeded simulations in `scoring_test.go`. The range runs from learners who always guess to learners who always choose "I don't know" when unsure.

| Learner | Exact level | Within one level |
| --- | --- | --- |
| N5 | 74% to 86% | at least 99% |
| N4 | 70% to 84% | at least 99% |
| N3 | 70% to 83% | at least 99% |
| N2 | 72% to 85% | at least 99% |
| N1 | 87% to 90% | at least 99% |

Complete beginners and random guessers reach "Start with the basics" in more than 99% of runs. Learners with one skill at a different level get an exact overall result in 47% to 63% of runs and land within one level in 97% to 98%.

These simulations use the same chances as the scoring rule, so they show its best case. The chances have not been calibrated with real learners or official results.
