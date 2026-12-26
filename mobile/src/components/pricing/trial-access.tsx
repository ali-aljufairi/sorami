import { useState } from "react"
import { View } from "react-native"
import { useAuth } from "@clerk/expo"
import { useRouter } from "expo-router"
import { Button, Field, Heading, Text, toast } from "@/components/ui"
import { useRedeemTrial, useSubscription } from "@/hooks/use-plan"
import { useTheme } from "@/lib/theme"

const messages: Record<string, string> = {
  TRIAL_INVALID: "This code is invalid or no longer available. Check it and try again.",
  TRIAL_USED: "You’ve already used a trial code on this account.",
  PLAN_ACTIVE: "You already have an active plan. Only Free accounts can use a trial code.",
  SUBSCRIPTION_UNAVAILABLE: "We couldn’t verify your plan. Try again in a few minutes.",
  RATE_LIMITED: "Too many attempts. Please wait a few minutes before trying again.",
}

function trialError(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : ""
  return messages[code] ?? "We couldn’t confirm your trial. Check your connection and try again."
}

function TrialForm() {
  const redeem = useRedeemTrial()
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  function submit() {
    if (redeem.isPending) return
    if (!code.trim()) return setError("Enter your trial code.")
    setError("")
    redeem.mutate(code, {
      onSuccess: () => toast("Your Pro trial is active."),
      onError: (failure) => setError(trialError(failure)),
    })
  }
  return (
    <View style={{ gap: 12 }}>
      <Field
        label="Trial code"
        value={code}
        error={error || undefined}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        returnKeyType="done"
        editable={!redeem.isPending}
        onSubmitEditing={submit}
        onChangeText={(value) => {
          setCode(value)
          setError("")
        }}
      />
      <Button
        title={redeem.isPending ? "Checking code…" : "Redeem code"}
        loading={redeem.isPending}
        onPress={submit}
      />
    </View>
  )
}

export function TrialAccess() {
  const theme = useTheme()
  const router = useRouter()
  const { isSignedIn, userId } = useAuth()
  const plan = useSubscription()
  const { trialEndsAt } = plan
  const paid = plan.hasActiveSubscription && !trialEndsAt
  if (paid) return null

  let heading = "Try Pro free for two months"
  let description = "No card required. Your trial ends automatically with no charge."
  let action
  if (!isSignedIn) {
    description = "Have a trial code? Sign in to use it. No card or automatic renewal."
    action = (
      <Button
        title="Sign in to redeem"
        onPress={() => router.push({ pathname: "/sign-in", params: { redirect_url: "/pricing" } })}
      />
    )
  } else if (!plan.plan) {
    description = plan.isError
      ? "We couldn’t check your plan. Reconnect or try again."
      : "Checking trial eligibility…"
    if (plan.isError)
      action = <Button title="Check plan again" variant="outline" onPress={() => void plan.refetch()} />
  } else if (trialEndsAt) {
    const date = new Date(trialEndsAt).toLocaleString("en", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
    heading = "Your Pro trial is active"
    description = `Trial ends ${date}. This trial won’t renew or charge you. You’ll return to Free unless you have a paid subscription.`
  } else if (plan.trialUsed) {
    heading = "Your Pro trial has ended"
    description = "You’re back on Free. Each account can use one trial code."
  } else action = <TrialForm key={userId} />

  return (
    <View style={{ gap: 12, paddingBottom: 24, borderBottomWidth: 1, borderColor: theme.border }}>
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        <Heading size="xl">{heading}</Heading>
        <Text tone="mutedForeground">{description}</Text>
      </View>
      {action}
    </View>
  )
}
