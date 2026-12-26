import type { ReactNode } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { CheckCircle2 } from "lucide-react-native"
import { TextButton } from "@/components/library/translation"
import { Button, Facts, Heading, Screen, Text } from "@/components/ui"
import { useMarkGrammarAsLearned, type GrammarPointDetail } from "@/hooks/use-grammar"
import { paragraphs, splitStructure } from "@/lib/library/grammar"
import { useTheme } from "@/lib/theme"
import { Examples } from "./examples"

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme()
  return (
    <View style={{ borderTopWidth: 1, borderColor: theme.border, paddingVertical: 18, gap: 10 }}>
      <Heading size="lg">{title}</Heading>
      {children}
    </View>
  )
}

function Paragraphs({ text }: { text: string }) {
  return paragraphs(text).map((paragraph, index) => <Text key={index}>{paragraph}</Text>)
}

export function GrammarDetail({ point, retry }: { point: GrammarPointDetail; retry: () => void }) {
  const { details, structure, relations } = point
  const parts = structure ? splitStructure(structure) : undefined
  return (
    <Screen title="Grammar" footer={<Learned point={point} retry={retry} />}>
      <View style={{ paddingBottom: 18, gap: 4 }}>
        <Heading ja size={34}>
          {point.key}
        </Heading>
        <Facts
          ja
          size="lg"
          tone="mutedForeground"
          items={[point.level, point.base_form !== point.key && point.base_form]}
        />
      </View>
      {!!details?.meaning && (
        <Section title="Meaning">
          <Text size="lg">{details.meaning}</Text>
        </Section>
      )}
      {parts && (
        <Section title="Structure">
          {parts.patterns.map((pattern, index) => (
            <Text key={index} ja tone="primary">
              {pattern}
            </Text>
          ))}
          {parts.notes.map((note, index) => (
            <Text key={index} ja size="sm" tone="mutedForeground">
              {note}
            </Text>
          ))}
        </Section>
      )}
      {!!point.examples?.length && <Examples examples={point.examples} readings={point.readings ?? []} />}
      {!!relations?.length && (
        <Section title="Related grammar">
          {relations.map((relation) => (
            <View key={relation.id} style={{ gap: 2 }}>
              <Text ja weight="bold">
                {relation.pattern}
              </Text>
              {!!relation.description && <Text tone="mutedForeground">{relation.description}</Text>}
            </View>
          ))}
        </Section>
      )}
      {!!(details?.notes || details?.fun_fact || details?.caution?.length) && (
        <Section title="Usage notes">
          {!!details.notes && <Paragraphs text={details.notes} />}
          {!!details.caution?.length && (
            <View style={{ gap: 8, marginVertical: 6 }}>
              <Heading size="base">Watch out for</Heading>
              {details.caution.map((note, index) => (
                <Paragraphs key={index} text={note} />
              ))}
            </View>
          )}
          {!!details.fun_fact && (
            <View style={{ gap: 8 }}>
              <Heading size="base">Fun fact</Heading>
              <Paragraphs text={details.fun_fact} />
            </View>
          )}
        </Section>
      )}
    </Screen>
  )
}

function Learned({ point, retry }: { point: GrammarPointDetail; retry: () => void }) {
  const theme = useTheme()
  const router = useRouter()
  const learn = useMarkGrammarAsLearned(point.id)
  if (point.is_learned == null)
    return <Button title="Couldn’t check your progress. Try again" variant="outline" onPress={retry} />
  if (point.is_learned)
    return (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
          <CheckCircle2 size={20} color={theme.success} />
          <Text weight="semibold" tone="success">
            Saved as learned
          </Text>
        </View>
        <TextButton
          title="View learned"
          label="View learned grammar"
          onPress={() => router.push({ pathname: "/grammar", params: { status: "learned" } })}
        />
      </View>
    )
  return (
    <View style={{ gap: 8 }}>
      {learn.isError && (
        <Text size="sm" tone="destructive" accessibilityRole="alert">
          Couldn’t confirm your progress. Try again.
        </Text>
      )}
      <Button
        title="Mark as learned"
        icon={CheckCircle2}
        loading={learn.isPending}
        onPress={() => learn.mutate()}
      />
    </View>
  )
}
