import { useState } from "react"
import { FlatList, Pressable, View } from "react-native"
import { useRouter } from "expo-router"
import { Check, ChevronDown, ChevronUp, RotateCcw, X } from "lucide-react-native"
import { Mochi } from "@/components/mochi"
import { ReadingText } from "@/components/reading-text"
import { Button, Heading, Screen, Text } from "@/components/ui"
import { useNextClipReview } from "@/hooks/use-clips"
import type { ClipPrompt, ClipRun } from "@/lib/clips/session"
import { gutter, useTheme } from "@/lib/theme"
import type { GrammarResult } from "@/types/api"
import { ClipPlayer } from "./clip-player"

function ClipReplay({ prompt }: { prompt: ClipPrompt }) {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const Icon = open ? ChevronUp : ChevronDown
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6 }}
      >
        <Text tone="primary" weight="semibold">
          Replay clip
        </Text>
        <Icon size={18} color={theme.primary} />
      </Pressable>
      {open && <ClipPlayer clip={prompt.clip} />}
    </View>
  )
}

function AnswerReview({ prompt, row }: { prompt: ClipPrompt; row: GrammarResult["results"][number] }) {
  const theme = useTheme()
  const Icon = row.is_correct ? Check : X
  const color = row.is_correct ? theme.success : theme.destructive
  return (
    <View style={{ borderTopWidth: 1, borderColor: theme.border, paddingTop: 14, paddingBottom: 6, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon size={20} color={color} />
        <Text weight="semibold" style={{ color }}>
          {row.is_correct ? "Correct" : "Incorrect"}
        </Text>
      </View>
      <ReadingText text={prompt.text} weight="semibold" size="lg" />
      {!row.is_correct && (
        <View>
          <Text size="sm" tone="mutedForeground">
            You chose
          </Text>
          <ReadingText text={prompt.options[row.user_answer] ?? ""} tone="mutedForeground" />
        </View>
      )}
      <ReadingText text={prompt.options[row.correct_index] ?? ""} weight="semibold" tone="success" />
      {prompt.explanation ? <ReadingText text={prompt.explanation} /> : null}
      <ClipReplay prompt={prompt} />
    </View>
  )
}

export function ClipResults({
  run,
  result,
  onAgain,
  onReset,
}: {
  run: ClipRun
  result: GrammarResult
  onAgain: () => void
  onReset: () => void
}) {
  const theme = useTheme()
  const router = useRouter()
  const next = useNextClipReview(result.session_id)
  const rows = new Map(result.results.map((row) => [row.question_id, row]))
  return (
    <Screen
      title="Clips"
      scroll={false}
      padded={false}
      footer={<Button title="Practice again" icon={RotateCcw} onPress={onAgain} />}
    >
      <FlatList
        data={run.prompts}
        keyExtractor={(prompt) => String(prompt.id)}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 32 }}
        renderItem={({ item }) => {
          const row = rows.get(item.id)
          return row ? <AnswerReview prompt={item} row={row} /> : null
        }}
        ListHeaderComponent={
          <>
            <View
              style={{
                marginHorizontal: -gutter,
                paddingHorizontal: gutter,
                paddingVertical: 20,
                backgroundColor: theme.ice,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <View style={{ flex: 1, gap: 4 }} accessibilityLiveRegion="polite">
                <Heading style={{ color: theme.ink }}>
                  {result.correct_count} of {result.total} correct
                </Heading>
                {next && <Text style={{ color: theme.ink }}>Next review {next}</Text>}
              </View>
              <Mochi pose="cheer" width={110} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
              <Button title="Change settings" variant="ghost" onPress={onReset} />
              <Button title="Go to Today" variant="ghost" onPress={() => router.navigate("/dashboard")} />
            </View>
            <Heading size="xl" style={{ marginTop: 12, marginBottom: 12 }}>
              Your answers
            </Heading>
          </>
        }
      />
    </Screen>
  )
}
