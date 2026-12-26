import { useState } from "react"
import { Linking, View } from "react-native"
import { useRouter } from "expo-router"
import { ArrowRight, Mic, RotateCcw, Square } from "lucide-react-native"
import { useSpeechStudy } from "@/hooks/use-speech"
import { useTheme } from "@/lib/theme"
import { Button, Heading, Screen, SwitchRow, Text } from "@/components/ui"
import { RecordingMeter, RecordingPlayer } from "./recording"
import { SpeechResults, Transcript } from "./results"
import { ideas, SceneIdea } from "./scene-idea"

const progress = {
  opening: "Waiting for microphone access…",
  transcribing: "Transcribing your recording…",
  reviewing: "Reviewing your description…",
  saving: "Saving your session…",
}

type Speech = ReturnType<typeof useSpeechStudy>

function Controls({ speech }: { speech: Speech }) {
  const theme = useTheme()
  const router = useRouter()
  const { phase, clip, transcription } = speech
  if (phase === "recording")
    return (
      <Button title="Stop recording" icon={Square} variant="destructive" onPress={() => void speech.stop()} />
    )
  if (phase !== "idle" && phase !== "done") return <Button title={progress[phase]} loading />
  if (!clip)
    return (
      <View style={{ flexDirection: "row", gap: 10 }}>
        {speech.blocked && (
          <Button title="Open settings" variant="outline" onPress={() => void Linking.openSettings()} />
        )}
        <Button title="Start recording" icon={Mic} style={{ flex: 1 }} onPress={() => void speech.start()} />
      </View>
    )
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Button title="Record again" icon={Mic} variant="outline" onPress={() => void speech.start()} />
      {transcription ? (
        <Button
          title="Finish"
          trailing={<ArrowRight size={19} color={theme.primaryForeground} />}
          style={{ flex: 1 }}
          onPress={() => router.dismissTo("/dashboard")}
        />
      ) : (
        <Button title="Transcribe" icon={RotateCcw} style={{ flex: 1 }} onPress={() => void speech.stop()} />
      )}
    </View>
  )
}

export function SpeechStudy({ sessionId }: { sessionId: string }) {
  const speech = useSpeechStudy(sessionId)
  const [idea, setIdea] = useState(0)
  const { phase, transcription, clip, error, unsaved } = speech
  const ready = phase === "idle" || phase === "done"
  return (
    <Screen
      title="Speak and describe"
      footer={
        <View style={{ gap: 10 }}>
          {!!error && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text
                size="sm"
                weight="medium"
                tone="destructive"
                accessibilityLiveRegion="assertive"
                style={{ flex: 1 }}
              >
                {error}
              </Text>
              {unsaved && ready && <Button title="Retry save" variant="ghost" onPress={speech.retrySave} />}
            </View>
          )}
          <Controls speech={speech} />
        </View>
      }
    >
      <View style={{ gap: 22 }}>
        {transcription ? (
          <Transcript text={transcription} />
        ) : (
          <SceneIdea
            idea={ideas[idea]}
            recording={phase === "recording"}
            ready={ready}
            onNext={() => setIdea((idea + 1) % ideas.length)}
          />
        )}
        {clip ? (
          <RecordingPlayer uri={clip.file.uri} seconds={clip.duration} />
        ) : (
          <View style={{ gap: 12 }}>
            <Heading size="xl">Describe a scene in Japanese</Heading>
            <RecordingMeter
              seconds={speech.seconds}
              levels={speech.levels}
              recording={phase === "recording"}
            />
            <SwitchRow
              title="Create an image from my description"
              value={speech.includeImage}
              disabled={!ready}
              onChange={speech.setIncludeImage}
            />
          </View>
        )}
        {!!transcription && (
          <SpeechResults analysis={speech.analysis} image={speech.image} includeImage={speech.includeImage} />
        )}
      </View>
    </Screen>
  )
}
