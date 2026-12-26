import { useRef, useState } from "react"
import { View } from "react-native"
import { Alert } from "@/lib/alert"
import { useLocalSearchParams, usePreventRemove } from "expo-router"
import { Button, Heading, Loading, Screen, Text } from "@/components/ui"
import { useClipSet } from "@/hooks/use-clips"
import { useStudySound } from "@/lib/study-sounds"
import { ClipSetError, type ClipDraft, type ClipRun } from "@/lib/clips/session"
import { ClipQuestion } from "./clip-question"
import { ClipResults } from "./clip-results"
import { ClipSetup } from "./clip-setup"

export function ClipSession() {
  const { review } = useLocalSearchParams<{ review?: string }>()
  const sound = useStudySound()
  const { start, submit, warm } = useClipSet()
  const [draft, setDraft] = useState<ClipDraft>({
    type: "all",
    count: 10,
    series: "",
    due: review === "due",
  })
  const [run, setRun] = useState<ClipRun | null>(null)
  const [index, setIndex] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const busy = useRef(false)

  function reset() {
    start.reset()
    submit.reset()
    setRun(null)
    setPicks([])
    setIndex(0)
  }
  function leave() {
    if (submit.isPending) return
    if (!picks.length) return reset()
    Alert.alert("Discard this set?", "Your answers haven’t been saved.", [
      { text: "Keep going", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: reset },
    ])
  }
  usePreventRemove(!!run && !submit.data, leave)

  function launch(options: ClipDraft) {
    if (busy.current) return
    busy.current = true
    setDraft(options)
    start.mutate(options, {
      onSuccess: (next) => {
        submit.reset()
        setPicks([])
        setIndex(0)
        setRun(next)
      },
      onSettled: () => {
        busy.current = false
      },
    })
  }
  function pick(choice: number) {
    if (!run || picks.length !== index) return
    sound(choice === run.prompts[index].correct ? "correct" : "wrong")
    setPicks([...picks, choice])
    const next = run.prompts[index + 1]?.clip
    if (next?.kind === "video") warm(next.clip_id)
  }
  function finish() {
    if (!run || busy.current || picks.length !== run.prompts.length) return
    busy.current = true
    submit.mutate(
      { run, picks },
      {
        onSuccess: () => sound("complete"),
        onSettled: () => {
          busy.current = false
        },
      },
    )
  }

  if (!run)
    return (
      <ClipSetup
        draft={draft}
        onChange={(next) => {
          if (start.isError) start.reset()
          setDraft(next)
        }}
        onStart={launch}
        starting={start.isPending}
        problem={
          start.error
            ? start.error instanceof ClipSetError
              ? start.error.message
              : "Couldn’t start this set. Check your connection and try again."
            : undefined
        }
      />
    )
  if (submit.isPending)
    return (
      <Screen title="Clips" back={false}>
        <Loading label="Saving your answers…" />
      </Screen>
    )
  if (submit.isError)
    return (
      <Screen
        title="Clips"
        onBack={leave}
        footer={
          <View style={{ gap: 8 }}>
            <Button title="Retry save" onPress={finish} />
            <Button title="Discard this set" variant="ghost" onPress={leave} />
          </View>
        }
      >
        <Heading size="xl">We couldn’t confirm the save</Heading>
        <Text style={{ marginTop: 8 }} accessibilityRole="alert">
          Your answers are still here.
        </Text>
      </Screen>
    )
  if (submit.data)
    return (
      <ClipResults
        run={run}
        result={submit.data}
        onReset={reset}
        onAgain={() => {
          reset()
          launch(draft)
        }}
      />
    )
  return (
    <ClipQuestion
      key={run.id + "-" + index}
      prompt={run.prompts[index]}
      index={index}
      total={run.prompts.length}
      answer={picks[index]}
      onPick={pick}
      onNext={() => (index + 1 === run.prompts.length ? finish() : setIndex(index + 1))}
      onLeave={leave}
    />
  )
}
