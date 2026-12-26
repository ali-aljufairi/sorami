import { useState } from "react"
import { View } from "react-native"
import { Alert } from "@/lib/alert"
import { usePreventRemove, useRouter } from "expo-router"
import { PlanGate } from "@/components/plan-gate"
import { Button, Failed, Loading, Message, Screen, Text } from "@/components/ui"
import { useAssistant, useConversation, useConversationUsage, voiceKey } from "@/hooks/use-conversation"
import { ActiveCall } from "./active-call"
import { CallBridge } from "./call-bridge"
import { CallResults } from "./call-results"
import { ScenarioPicker } from "./scenario-picker"

type Usage = NonNullable<ReturnType<typeof useConversationUsage>["data"]>

function UsageLine({ usage }: { usage: Usage }) {
  const router = useRouter()
  if (usage.plan !== "basic") return null
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 }}>
      <Text tone="mutedForeground" style={{ flex: 1 }}>
        {usage.remaining} of {usage.limit} calls left this month
      </Text>
      {usage.remaining <= 3 && (
        <Button title="Upgrade" variant="ghost" onPress={() => router.push("/pricing")} />
      )}
    </View>
  )
}

function CallScreen({ sessionId, usage }: { sessionId: string; usage: Usage }) {
  const { session, state, page, reload, bridge } = useConversation(sessionId)
  const [assistant, setAssistant] = useAssistant()
  const [discard, setDiscard] = useState(false)
  const ended = state.status === "ended"
  const unsaved = ended && (state.save === "failed" || state.save === "saving")
  const inCall = state.status !== "idle" && !ended
  usePreventRemove((inCall || unsaved) && !discard, ({ repeat }) => {
    if (inCall) return void session.end()
    if (state.save === "saving") return
    Alert.alert("Leave without saving?", "This conversation will be lost.", [
      { text: "Stay", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => {
          setDiscard(true)
          repeat()
        },
      },
    ])
  })
  return (
    <View style={{ flex: 1 }}>
      {state.status === "idle" ? (
        <ScenarioPicker
          assistant={assistant}
          onChange={setAssistant}
          onStart={() => void session.start(assistant.id)}
          onReload={reload}
          page={page}
          error={state.error}
          usage={<UsageLine usage={usage} />}
        />
      ) : ended ? (
        <CallResults name={assistant.name} state={state} onRetry={() => void session.save()} />
      ) : (
        <ActiveCall assistant={assistant} session={session} state={state} />
      )}
      {!ended && <CallBridge bridge={bridge} />}
    </View>
  )
}

export function Conversation({ sessionId }: { sessionId: string }) {
  const router = useRouter()
  const usage = useConversationUsage(sessionId)
  const [admitted, setAdmitted] = useState(false)
  const data = usage.data
  const allowed = data && (data.plan === "pro" || (data.plan === "basic" && data.remaining > 0))
  if (allowed && !admitted) setAdmitted(true)
  if (voiceKey && data && (allowed || admitted)) return <CallScreen sessionId={sessionId} usage={data} />
  return (
    <Screen title="Conversation">
      {!voiceKey ? (
        <Message title="Voice calls aren’t available">
          <Button title="Go to Study" variant="outline" onPress={() => router.navigate("/study")} />
        </Message>
      ) : usage.isPending ? (
        <Loading label="Checking your plan…" />
      ) : !data ? (
        <Failed
          message="We couldn’t check your plan. Check your connection and try again."
          onRetry={() => void usage.refetch()}
        />
      ) : data.plan === "basic" ? (
        <Message title="Monthly call limit reached" body="Pro has unlimited calls.">
          <Button title="Upgrade to Pro" variant="sun" onPress={() => router.push("/pricing")} />
        </Message>
      ) : (
        <PlanGate feature="Conversation">
          <Failed
            message="We couldn’t confirm your call allowance. Please try again."
            onRetry={() => void usage.refetch()}
          />
        </PlanGate>
      )}
    </Screen>
  )
}
