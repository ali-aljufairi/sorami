import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Failed, Field, Loading, Message, Screen, Text, toast } from "@/components/ui"
import { useClipLibrary, useReviewTranscript, useTranscript } from "@/hooks/use-clips"
import { ApiError } from "@/lib/api-client"
import type { ClipTranscript } from "@/types/api"
import { ClipPlayer } from "./clip-player"

function episode(line: ClipTranscript) {
  return [line.season != null && "S" + line.season, line.episode != null && "E" + line.episode]
    .filter(Boolean)
    .join("")
}

function TranscriptEditor({
  line,
  pending,
  onDone,
  onReload,
}: {
  line: ClipTranscript
  pending: number
  onDone: () => void
  onReload: () => void
}) {
  const save = useReviewTranscript(line)
  const [heard, setHeard] = useState(false)
  const [japanese, setJapanese] = useState(line.japanese)
  const [english, setEnglish] = useState(line.english ?? "")
  const changed = save.error instanceof ApiError && save.error.status === 409
  function confirm() {
    if (!heard || save.isPending || !japanese.trim()) return
    save.mutate(
      { japanese, english },
      {
        onSuccess: () => {
          toast("Transcript confirmed for quizzes.")
          onDone()
        },
      },
    )
  }
  return (
    <Screen
      title="Check transcripts"
      footer={
        <View style={{ gap: 8 }}>
          {save.error && (
            <Text tone="destructive" accessibilityRole="alert">
              {changed
                ? "This clip changed."
                : "Couldn’t save this transcript. Check your text and connection, then try again."}
            </Text>
          )}
          {changed ? (
            <Button title="Load latest transcript" onPress={onReload} />
          ) : (
            <Button
              title={heard ? "Confirm for quizzes" : "Play the full clip to confirm"}
              disabled={!heard || !japanese.trim()}
              loading={save.isPending}
              onPress={confirm}
            />
          )}
          {pending > 1 && (
            <Button title="Skip for now" variant="ghost" disabled={save.isPending} onPress={onDone} />
          )}
        </View>
      }
    >
      <View style={{ gap: 16 }}>
        <ClipPlayer
          clip={{
            kind: "video",
            clip_id: line.id,
            series: line.series,
            title: line.title,
            episode: episode(line),
            duration_ms: line.duration_ms,
            transcribed: true,
          }}
          onEnded={() => setHeard(true)}
        />
        <Field
          label="Japanese transcript"
          ja
          multiline
          maxLength={300}
          value={japanese}
          editable={!save.isPending}
          onChangeText={setJapanese}
        />
        <Field
          label="English meaning (optional)"
          multiline
          maxLength={500}
          value={english}
          editable={!save.isPending}
          onChangeText={setEnglish}
        />
      </View>
    </Screen>
  )
}

export function TranscriptReview() {
  const router = useRouter()
  const library = useClipLibrary()
  const [after, setAfter] = useState(0)
  const pending = library.data?.pending ?? 0
  const next = useTranscript(after, pending > 0)
  const line = next.data?.line
  if (pending > 0 && line && !next.isFetching)
    return (
      <TranscriptEditor
        key={line.id + line.updated_at}
        line={line}
        pending={pending}
        onDone={() => setAfter(line.id)}
        onReload={() => {
          void next.refetch()
          void library.refetch()
        }}
      />
    )
  return (
    <Screen title="Check transcripts">
      {library.isPending || (pending > 0 && (next.isPending || next.isFetching)) ? (
        <Loading label="Loading transcript…" />
      ) : !library.data || next.isError ? (
        <Failed
          message="Couldn’t load this transcript. Check your connection and try again."
          onRetry={() => void (library.data ? next.refetch() : library.refetch())}
        />
      ) : (
        <Message title="All transcripts checked" pose="cheer">
          <Button title="Back to clips" onPress={() => router.navigate("/study/clips")} />
        </Message>
      )}
    </Screen>
  )
}
