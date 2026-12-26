import type { ReactNode } from "react"
import { Linking, View } from "react-native"
import { useRouter } from "expo-router"
import { ReadingText } from "@/components/reading-text"
import { Button, Facts, Text, toast } from "@/components/ui"
import type { Prompt } from "@/lib/practice/session"
import { isJapanese } from "./prompt"

export function Explanation({ text }: { text: string }) {
  return isJapanese(text) ? <ReadingText text={text} /> : <Text>{text}</Text>
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Text weight="semibold" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  )
}

function CardReveal({ reveal, picked }: { reveal: NonNullable<Prompt["reveal"]>; picked?: number }) {
  const { correct, choices } = reveal
  const written = correct.kanji || correct.character
  const choice = picked === undefined ? undefined : choices[picked]
  const pickedWritten = choice?.kanji || choice?.character
  const pickedKana = choice?.kana !== pickedWritten && choice?.kana
  return (
    <View style={{ gap: 6 }}>
      <Facts ja weight="semibold" size="lg" items={[written, correct.kana !== written && correct.kana]} />
      <Facts items={[correct.english || correct.meanings, correct.part_of_speech]} />
      {!!correct.onyomi && (
        <Text>
          On’yomi reading <Text ja>{correct.onyomi}</Text>
        </Text>
      )}
      {!!correct.kunyomi && (
        <Text>
          Kun’yomi reading <Text ja>{correct.kunyomi}</Text>
        </Text>
      )}
      {!!(pickedWritten || pickedKana) && (
        <View>
          <Text size="sm" tone="mutedForeground">
            You chose
          </Text>
          <Facts ja items={[pickedWritten, pickedKana, choice?.english || choice?.meanings]} />
        </View>
      )}
    </View>
  )
}

function QuizFeedback({ prompt }: { prompt: Prompt }) {
  const router = useRouter()
  const { translation, explanation, structure, grammar_point_id: grammar, glosses } = prompt.feedback!
  const report = () => {
    const subject = encodeURIComponent("Sorami question " + prompt.id + " (" + prompt.quizQuestionType + ")")
    Linking.openURL("mailto:support@aljufairi.org?subject=" + subject).catch(() =>
      toast("Couldn’t open your mail app. Write to support@aljufairi.org.", { error: true }),
    )
  }
  return (
    <View style={{ gap: 16 }}>
      {!!translation && (
        <Section title="Translation">
          <Explanation text={translation} />
        </Section>
      )}
      {glosses?.length === prompt.options.length && (
        <Section title="Choice meanings">
          {glosses.map((gloss, index) => (
            <View key={index} style={{ gap: 2, paddingVertical: 4 }}>
              <ReadingText text={prompt.options[index]} weight="semibold" />
              <Explanation text={gloss} />
            </View>
          ))}
        </Section>
      )}
      {!!explanation && (
        <Section title="Explanation">
          <Explanation text={explanation} />
        </Section>
      )}
      {!!structure && (
        <Section title="Structure">
          <Explanation text={structure} />
        </Section>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 20 }}>
        {!!grammar && (
          <Button
            variant="ghost"
            title="View grammar point"
            onPress={() => router.push(("/grammar/" + grammar) as never)}
          />
        )}
        {!!prompt.quizQuestionType && (
          <Button variant="ghost" title="Report this question" onPress={report} />
        )}
      </View>
    </View>
  )
}

export function Feedback({ prompt, answer }: { prompt: Prompt; answer: number }) {
  return (
    <View style={{ gap: 14 }}>
      {prompt.reveal && (
        <CardReveal reveal={prompt.reveal} picked={answer === prompt.correct ? undefined : answer} />
      )}
      {prompt.feedback ? (
        <QuizFeedback prompt={prompt} />
      ) : (
        !!prompt.explanation && <Explanation text={prompt.explanation} />
      )}
    </View>
  )
}
