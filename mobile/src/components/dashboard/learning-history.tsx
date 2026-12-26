import { View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Failed, Heading, Loading, Message, Row, SwitchRow, Text } from "@/components/ui"
import { ReadingText } from "@/components/reading-text"
import { useLearningHistory, useShareLearning } from "@/hooks/use-dashboard"
import { activityLink } from "@/lib/dashboard-data"
import { newStudySessionPath } from "@/lib/study-session-path"
import { useTheme } from "@/lib/theme"

type History = ReturnType<typeof useLearningHistory>

export function LearningHistory({ history }: { history: History }) {
  const [sharing, setSharing] = useShareLearning()
  const { data } = history
  return (
    <>
      {data ? (
        <>
          <Totals activity={data.activity} />
          {data.terms.length > 0 && <Terms terms={data.terms} furigana={data.furigana} />}
        </>
      ) : history.isError ? (
        <Failed message="Couldn’t load your learning history." onRetry={() => void history.refetch()} />
      ) : (
        <Loading label="Loading your history…" />
      )}
      <View style={{ marginTop: 28 }}>
        <SwitchRow title="Share this summary with Mochi" value={sharing} onChange={setSharing} />
        <Text size="sm" tone="mutedForeground" style={{ paddingTop: 10 }}>
          When you ask a question on this device, Mochi (OpenAI) can use the totals
          and practice terms shown here. This summary excludes messages, transcripts, show titles and video.
          Turning it off stops future sharing of the summary.
        </Text>
      </View>
    </>
  )
}

function Totals({ activity }: { activity: NonNullable<History["data"]>["activity"] }) {
  const router = useRouter()
  if (!activity.length) {
    return (
      <Message title="No sessions in the last 30 days">
        <Button title="Start studying" onPress={() => router.push("/study")} />
      </Message>
    )
  }
  return (
    <>
      <Heading size="lg">Last 30 days</Heading>
      {activity.map((row) => {
        const target = activityLink({ type: row.subject, name: "" })
        return (
          <Row
            key={row.subject}
            title={target.title}
            detail={[
              `${row.sessions.toLocaleString("en")} ${row.sessions === 1 ? "session" : "sessions"}`,
              !!row.answers &&
                `${row.correct.toLocaleString("en")} of ${row.answers.toLocaleString("en")} correct`,
            ]}
            onPress={() =>
              router.push(target.sessionType ? newStudySessionPath(target.sessionType) : target.href)
            }
          />
        )
      })}
    </>
  )
}

function Terms({ terms, furigana }: Pick<NonNullable<History["data"]>, "terms" | "furigana">) {
  const router = useRouter()
  const theme = useTheme()
  return (
    <View style={{ paddingTop: 28, gap: 4 }}>
      <Heading size="lg">Missed words and kanji</Heading>
      {terms.map((row, index) => (
        <View
          key={`${row.subject}-${row.term}`}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            minHeight: 64,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderColor: theme.border,
          }}
        >
          <View style={{ flex: 1 }}>
            <ReadingText text={row.term} spans={furigana?.[index]} size="xl" weight="semibold" />
            <Text size="sm" tone="mutedForeground">
              Missed {row.misses} of {row.attempts}
            </Text>
          </View>
          <Button
            title="Look up"
            variant="ghost"
            accessibilityLabel={`Look up ${row.term}`}
            onPress={() => router.push(`/vocabulary?q=${encodeURIComponent(row.term)}`)}
          />
        </View>
      ))}
    </View>
  )
}
