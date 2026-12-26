import { View } from "react-native"
import { useRouter } from "expo-router"
import { ArrowRight } from "lucide-react-native"
import { Button, Heading, Screen, Select, Text } from "@/components/ui"
import { useTheme } from "@/lib/theme"
import { levels } from "./setup-source"

export function QuizSetup({
  level,
  count,
  onLevel,
  onCount,
  score,
  failed,
  pending,
  ready,
  onStart,
}: {
  level: number
  count: number
  onLevel: (level: number) => void
  onCount: (count: number) => void
  score?: { correct: number; total: number }
  failed: boolean
  pending: boolean
  ready: boolean
  onStart: () => void
}) {
  const theme = useTheme()
  const router = useRouter()
  return (
    <Screen
      title="Quiz"
      footer={
        <Button
          title={pending ? "Generating…" : "Start quiz"}
          variant="sun"
          loading={pending}
          disabled={!ready}
          onPress={onStart}
          trailing={pending ? undefined : <ArrowRight size={20} color={theme.ink} />}
        />
      }
    >
      {score && (
        <View
          accessibilityLiveRegion="polite"
          style={{
            alignItems: "flex-start",
            gap: 6,
            marginBottom: 20,
            paddingBottom: 14,
            borderBottomWidth: 1,
            borderColor: theme.border,
          }}
        >
          <Heading>
            {score.correct} of {score.total} correct
          </Heading>
          <Button variant="ghost" title="Go to Today" onPress={() => router.dismissTo("/dashboard")} />
        </View>
      )}
      <View
        pointerEvents={pending ? "none" : "auto"}
        style={{ flexDirection: "row", gap: 14, marginBottom: 20 }}
      >
        <View style={{ flex: 1 }}>
          <Select label="JLPT level" value={level} options={levels} onChange={onLevel} />
        </View>
        <View style={{ flex: 1 }}>
          <Select
            label="Questions"
            value={count}
            options={[3, 5, 10, 15, 20].map((value) => ({ value, label: String(value) }))}
            onChange={onCount}
          />
        </View>
      </View>
      {failed && (
        <View style={{ alignItems: "flex-start" }}>
          <Text tone="destructive" accessibilityRole="alert">
            Quiz generation is unavailable.
          </Text>
          <Button
            variant="ghost"
            title="Practice from the grammar library"
            onPress={() => router.push("/study/grammar")}
          />
        </View>
      )}
    </Screen>
  )
}
