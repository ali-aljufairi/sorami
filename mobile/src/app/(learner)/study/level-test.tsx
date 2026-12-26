import { useState } from "react"
import { View } from "react-native"
import { useAuth } from "@clerk/expo"
import { useLocalSearchParams, useRouter } from "expo-router"
import { LevelTestQuestionView } from "@/components/level-test/level-test-question"
import { LevelTestResultView } from "@/components/level-test/level-test-result"
import { PastResults } from "@/components/level-test/past-results"
import { Mochi } from "@/components/mochi"
import { Button, Failed, Heading, Loading, Screen, Text } from "@/components/ui"
import { useLevelTest, useLevelTestOverview, useStartLevelTest } from "@/hooks/use-level-test"

const title = "Level test"

export default function LevelTest() {
  const { userId } = useAuth()
  return <LevelTestSession key={userId} />
}

function LevelTestSession() {
  const router = useRouter()
  const requested = Number(useLocalSearchParams<{ result?: string }>().result)
  const resultId = Number.isInteger(requested) && requested > 0 ? requested : undefined
  const [running, setRunning] = useState<number>()
  const overview = useLevelTestOverview()
  const start = useStartLevelTest()
  const shown = useLevelTest(running ?? resultId)

  function begin() {
    if (start.isPending) return
    start.mutate(undefined, { onSuccess: (state) => setRunning(state.id) })
  }

  if (running ?? resultId) {
    if (shown.data?.result) {
      const { id, result } = shown.data
      return (
        <LevelTestResultView
          key={id}
          result={result}
          past={overview.data?.results.filter((past) => past.id !== id) ?? []}
          starting={start.isPending}
          startFailed={start.isError}
          onRetake={begin}
        />
      )
    }
    if (shown.data?.question && running) {
      return (
        <LevelTestQuestionView
          key={`${running}-${shown.data.number}`}
          test={shown.data}
          question={shown.data.question}
          onFinish={(id) => {
            setRunning(undefined)
            router.setParams({ result: String(id) })
          }}
        />
      )
    }
    if (shown.isPending || shown.isError) {
      return (
        <Screen title={title}>
          {shown.isError ? <Failed onRetry={() => void shown.refetch()} /> : <Loading />}
        </Screen>
      )
    }
  }

  return (
    <Screen
      title={title}
      footer={
        overview.data && (
          <View style={{ gap: 10 }}>
            {start.isError && (
              <Text size="sm" tone="destructive" accessibilityRole="alert">
                {start.error.message}
              </Text>
            )}
            <Button
              title={overview.data.active ? "Continue test" : "Start test"}
              loading={start.isPending}
              onPress={begin}
            />
          </View>
        )
      }
    >
      {overview.data ? (
        <View style={{ gap: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, gap: 8 }}>
              <Heading>Find your JLPT level</Heading>
              <Text>Up to 24 questions, about 7 minutes. If you leave, you can continue within a week.</Text>
            </View>
            <Mochi pose="think" width={112} />
          </View>
          <PastResults results={overview.data.results} />
        </View>
      ) : overview.isError ? (
        <Failed onRetry={() => void overview.refetch()} />
      ) : (
        <Loading />
      )}
    </Screen>
  )
}
