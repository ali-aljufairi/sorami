import { useState } from "react"
import { View } from "react-native"
import { useDrawingPractice, writingError, writingModes, type WritingMode } from "@/hooks/use-drawing"
import { gutter } from "@/lib/theme"
import { Button, Failed, Loading, Screen, Text, UnderlineTabs } from "@/components/ui"
import { Worksheet } from "./worksheet"

const tabs = [
  { value: "kanji", label: "Kanji" },
  { value: "word", label: "Word" },
  { value: "sentence", label: "Sentence" },
] as const

function PracticeTab({ mode, userId, active }: { mode: WritingMode; userId: string; active: boolean }) {
  const query = useDrawingPractice(mode, userId, active)
  const refresh = () => {
    void query.refetch({ cancelRefetch: false })
  }
  const problem = query.isError ? writingError(query.error, `Couldn’t load a new ${mode}.`) : ""
  return (
    <View style={{ flex: 1, display: active ? "flex" : "none" }}>
      {query.data ? (
        <>
          {!!problem && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: gutter }}>
              <Text tone="destructive" size="sm" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
                {problem}
              </Text>
              <Button title="Try again" variant="ghost" disabled={query.isFetching} onPress={refresh} />
            </View>
          )}
          <Worksheet
            key={query.dataUpdatedAt}
            prompt={query.data}
            active={active}
            loading={query.isFetching}
            refresh={refresh}
          />
        </>
      ) : query.isFetching ? (
        <Loading label={`Loading ${mode}…`} />
      ) : (
        problem && <Failed message={problem} onRetry={refresh} />
      )}
    </View>
  )
}

export function DrawingPractice({ userId }: { userId: string }) {
  const [mode, setMode] = useState<WritingMode>("kanji")
  return (
    <Screen title="Handwriting" scroll={false} padded={false}>
      <View style={{ paddingHorizontal: gutter }}>
        <UnderlineTabs options={tabs} value={mode} onChange={setMode} label="Writing practice" />
      </View>
      {writingModes.map((value) => (
        <PracticeTab key={value} mode={value} userId={userId} active={mode === value} />
      ))}
    </Screen>
  )
}
