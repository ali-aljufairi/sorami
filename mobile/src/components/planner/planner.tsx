import { useRef, useState } from "react"
import { Pressable, View, type TextInputInstance } from "react-native"
import { useRouter } from "expo-router"
import { CircleAlert, Mail, Send } from "lucide-react-native"
import { useDraft } from "@/components/chat/use-draft"
import { LearnerMochi } from "@/components/mochi"
import { Button, Field, Heading, Screen, Text } from "@/components/ui"
import { useApiClient } from "@/hooks/use-api"
import { useProfile } from "@/hooks/use-settings"
import { ApiError } from "@/lib/api-client"
import { useTheme } from "@/lib/theme"
import { PlanPreview, type PlanResult } from "./plan-preview"

type PlanResponse = PlanResult & { status?: string; data?: PlanResult }

const examples = ["Prepare for JLPT N3", "Remember similar kanji", "Read a short story in Japanese"]
const unconfirmed = "We couldn’t confirm delivery. Check your inbox before trying again."

function failure(cause: unknown) {
  if (cause instanceof ApiError && cause.status === 401)
    return "Your session expired. Sign in again to create your plan."
  if (cause instanceof ApiError && cause.status === 403)
    return "Your account doesn’t have access to study plans."
  return unconfirmed
}

export function Planner() {
  const theme = useTheme()
  const router = useRouter()
  const client = useApiClient()
  const profile = useProfile()
  const email = profile.data?.user?.email?.trim()
  const hasAddress = !!email && email.includes("@") && !email.endsWith("@clerk.user")
  const [goal, setGoal] = useDraft("planner-goal")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<PlanResult>()
  const sending = useRef(false)
  const field = useRef<TextInputInstance>(null)
  const sent = result?.email_sent === true
  const recipient = typeof result?.email_recipient === "string" ? result.email_recipient.trim() : ""

  function change(text: string) {
    setGoal(text)
    setResult(undefined)
    setError("")
  }

  async function generate() {
    if (sending.current || !hasAddress || profile.isError || sent) return
    sending.current = true
    setPending(true)
    setError("")
    try {
      const response = await client.post<PlanResponse>("/api/agent/plan/generate", {
        learning_goal: goal.trim() || undefined,
      })
      if (response.status && response.status !== "success") throw new Error("Plan unavailable")
      const data = response.data ?? response
      setResult(data)
      if (data.email_sent === true) setGoal("")
      else
        setError(
          data.email_sent === false
            ? "Your plan wasn’t sent. You can try again with the same goal."
            : unconfirmed,
        )
    } catch (cause) {
      setError(failure(cause))
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return (
    <Screen
      title="Study planner"
      footer={
        sent ? (
          <Button title="Finish" onPress={() => router.dismissTo("/dashboard")} />
        ) : (
          <Button
            title={pending ? "Creating plan…" : error ? "Try again" : "Create and email plan"}
            icon={Send}
            loading={pending}
            disabled={!hasAddress || profile.isError}
            onPress={() => void generate()}
          />
        )
      }
    >
      <View style={{ gap: 20 }}>
        {sent ? (
          <View
            accessibilityLiveRegion="polite"
            style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Heading size="xl" style={{ flex: 1 }}>
              Plan sent to {recipient || email}
            </Heading>
            <LearnerMochi pose="cheer" width={96} />
          </View>
        ) : (
          <>
            <View>
              <Field
                ref={field}
                label="Learning goal (optional)"
                placeholder="Leave blank for a general study plan."
                multiline
                value={goal}
                editable={!pending}
                onChangeText={change}
                style={{ minHeight: 96, textAlignVertical: "top" }}
              />
              <View style={{ marginTop: 4 }}>
                {examples.map((example) => (
                  <Pressable
                    key={example}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: pending }}
                    disabled={pending}
                    onPress={() => {
                      change(example)
                      field.current?.focus()
                    }}
                    style={{ minHeight: 48, justifyContent: "center", opacity: pending ? 0.5 : 1 }}
                  >
                    <Text size="sm" weight="medium" tone="primary">
                      {example}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Address
              email={hasAddress ? email : undefined}
              pending={profile.isPending}
              failed={profile.isError}
              onRetry={() => void profile.refetch()}
            />
          </>
        )}
        {pending && (
          <Text tone="mutedForeground" accessibilityLiveRegion="polite">
            This can take a minute.
          </Text>
        )}
        {!!error && (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 10 }}>
            <CircleAlert size={20} color={theme.destructive} />
            <Text tone="destructive" accessibilityRole="alert" style={{ flex: 1 }}>
              {error}
            </Text>
          </View>
        )}
        {result && <PlanPreview result={result} />}
      </View>
    </Screen>
  )
}

function Address({
  email,
  pending,
  failed,
  onRetry,
}: {
  email?: string
  pending: boolean
  failed: boolean
  onRetry: () => void
}) {
  const theme = useTheme()
  const problem = failed
    ? "Couldn’t load your email."
    : !email && !pending
      ? "Add an email to your account before sending."
      : undefined
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderTopWidth: 1,
        borderColor: theme.border,
        paddingTop: 16,
      }}
    >
      <Mail size={22} color={theme.primary} />
      <View style={{ flex: 1 }}>
        {pending ? (
          <Text>Checking your email…</Text>
        ) : problem ? (
          <Text accessibilityRole="alert">{problem}</Text>
        ) : (
          <>
            <Text size="sm" tone="mutedForeground">
              Send to
            </Text>
            <Text weight="medium">{email}</Text>
          </>
        )}
      </View>
      {problem && <Button title="Check again" variant="ghost" onPress={onRetry} />}
    </View>
  )
}
