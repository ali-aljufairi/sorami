import { View } from "react-native"
import { Select, SwitchRow } from "@/components/ui"
import { cardFields, type Preferences } from "@/lib/practice/preferences"
import { PART_OF_SPEECH_LABELS, PARTS_OF_SPEECH } from "@/types/pos-enum"
import { levels } from "./setup-source"
import { Disclosure, Toggles } from "./toggles"
import type { SetupContext, SetupState } from "./use-setup"

type Update = (changes: Partial<Preferences>) => void

const times = [
  { value: 0, label: "Off" },
  ...[10, 15, 20, 30, 60].map((value) => ({ value, label: value + " seconds" })),
]
const mastery = Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))
const modes = [
  { value: "show", label: "Show on card" },
  { value: "ask", label: "Ask for answer" },
  { value: "hide", label: "Hide" },
] as const
const parts = PARTS_OF_SPEECH.map((value) => ({ value, label: PART_OF_SPEECH_LABELS[value] }))

const flip = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

export function TimeTarget({ value, update }: { value: number; update: Update }) {
  return (
    <Select
      label="Time target per question"
      value={value}
      options={times}
      onChange={(timerDuration) => update({ timerDuration })}
    />
  )
}

function KanjiAnswers({ draft: p, update }: { draft: Preferences; update: Update }) {
  const answers = cardFields.kanji.filter((_, index) => p.ask[index])
  return (
    <Toggles
      label="Practice one answer field"
      options={cardFields.kanji.slice(1).map((label) => ({ value: label, label }))}
      selected={(field) =>
        answers.length === 1 && answers[0] === field && p.show[0] && !p.show.slice(1).some(Boolean)
      }
      onToggle={(field) =>
        update({
          show: cardFields.kanji.map((_, i) => i === 0),
          ask: cardFields.kanji.map((name) => name === field),
        })
      }
    />
  )
}

function CardFields({ names, draft: p, update }: { names: string[]; draft: Preferences; update: Update }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
      {names.map((name, i) => (
        <View key={name} style={{ flexGrow: 1, flexBasis: "45%" }}>
          <Select
            label={name}
            value={p.ask[i] ? "ask" : p.show[i] ? "show" : "hide"}
            options={modes}
            onChange={(mode) =>
              update({
                show: p.show.map((value, index) => (index === i ? mode === "show" : value)),
                ask: p.ask.map((value, index) => (index === i ? mode === "ask" : value)),
              })
            }
          />
        </View>
      ))}
    </View>
  )
}

export function PracticeOptions({
  subject,
  review,
  courses,
  draft: p,
  setup,
  update,
  inSession,
}: SetupContext & { setup: SetupState; update: Update; inSession: boolean }) {
  const { fields, words, automatic } = setup
  return (
    <Disclosure title="Practice options">
      {fields && !review && !courses && (!words || !p.course) && (
        <Toggles
          label="Include other JLPT levels"
          options={levels.filter(({ value }) => value !== p.level)}
          selected={(level) => p.otherLevels.includes(level)}
          onToggle={(level) => update({ otherLevels: flip(p.otherLevels, level) })}
        />
      )}
      {fields && (
        <SwitchRow
          title="Shuffle answer options"
          value={p.shuffle}
          onChange={(shuffle) => update({ shuffle })}
        />
      )}
      {fields && review && (
        <SwitchRow
          title="Choose fields for each card automatically"
          value={automatic}
          onChange={(automaticReview) => update({ automaticReview })}
        />
      )}
      {fields && !automatic && subject === "kanji" && <KanjiAnswers draft={p} update={update} />}
      {fields && !automatic && <CardFields names={fields} draft={p} update={update} />}
      {words && !p.course && (
        <Toggles
          label="Parts of speech"
          options={parts}
          selected={(part) => p.parts.includes(part)}
          onToggle={(part) => update({ parts: flip(p.parts, part) })}
        />
      )}
      {!inSession && <TimeTarget value={p.timerDuration} update={update} />}
      <Select
        label="Correct answers for mastery"
        value={p.requiredCorrectCount}
        options={mastery}
        onChange={(requiredCorrectCount) => update({ requiredCorrectCount })}
      />
    </Disclosure>
  )
}
