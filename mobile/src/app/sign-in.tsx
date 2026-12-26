import { useEffect, useState } from "react"
import { Platform, View } from "react-native"
import { useSignIn, useSignUp, useSSO } from "@clerk/expo"
import { makeRedirectUri } from "expo-auth-session"
import { useLocalSearchParams, useRouter, type Href } from "expo-router"
import * as WebBrowser from "expo-web-browser"
import { Mochi } from "@/components/mochi"
import { Button, Field, Screen, Text, UnderlineTabs } from "@/components/ui"
import { afterSignIn, rememberDestination } from "@/lib/destination"

WebBrowser.maybeCompleteAuthSession()

type Mode = "sign-in" | "sign-up"
type Step = "account" | "code" | "reset"
type Failure = {
  message?: string
  longMessage?: string
  errors?: { message?: string; longMessage?: string }[]
}

function describe(error: unknown) {
  const failure = error as Failure | null
  const first = failure?.errors?.[0]
  return (
    first?.longMessage ??
    first?.message ??
    failure?.longMessage ??
    failure?.message ??
    "We couldn’t sign you in. Please try again."
  )
}

export default function SignIn() {
  const router = useRouter()
  const params = useLocalSearchParams<{ mode?: string; redirect_url?: string }>()
  const { signIn } = useSignIn()
  const { signUp } = useSignUp()
  const { startSSOFlow } = useSSO()
  const [mode, setMode] = useState<Mode>(params.mode === "sign-up" ? "sign-up" : "sign-in")
  const [step, setStep] = useState<Step>("account")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState<string>()

  useEffect(() => {
    if (Platform.OS !== "android") return
    void WebBrowser.warmUpAsync().catch(() => {})
    return () => {
      void WebBrowser.coolDownAsync().catch(() => {})
    }
  }, [])

  async function run(name: string, action: () => Promise<void>) {
    setBusy(name)
    setError("")
    try {
      await action()
    } catch (reason) {
      setError(describe(reason))
    } finally {
      setBusy(undefined)
    }
  }
  const check = ({ error: reason }: { error: unknown }) => {
    if (reason) throw reason
  }
  const target = (created: boolean) =>
    afterSignIn(params.redirect_url, created ? "/onboarding" : "/dashboard")
  const navigate = () => router.replace(target(mode === "sign-up") as Href)

  async function finishSignIn() {
    rememberDestination(target(false))
    if (signIn.status === "complete") return check(await signIn.finalize({ navigate }))
    if (signIn.status === "needs_client_trust" || signIn.status === "needs_second_factor") {
      check(await signIn.mfa.sendEmailCode())
      setCode("")
      setStep("code")
      return
    }
    throw new Error("Finish signing in at sorami.aljufairi.org, then come back.")
  }
  async function finishSignUp() {
    if (signUp.status !== "complete") throw new Error("Finish creating your account at sorami.aljufairi.org.")
    rememberDestination(target(true))
    check(await signUp.finalize({ navigate }))
  }

  const provider = (strategy: "oauth_google" | "oauth_github") =>
    run(strategy, async () => {
      const result = await startSSOFlow({
        strategy,
        redirectUrl: makeRedirectUri({ scheme: "sorami", path: "sso-callback" }),
      })
      if (result.createdSessionId) {
        const destination = target(!!result.signUp?.createdSessionId)
        rememberDestination(destination)
        await result.setActive?.({ session: result.createdSessionId })
        router.replace(destination as Href)
      } else if (result.authSessionResult?.type === "success")
        throw new Error("Your account needs more details. Finish at sorami.aljufairi.org.")
    })

  const submit = () =>
    run("submit", async () => {
      const emailAddress = email.trim()
      if (mode === "sign-up") {
        check(await signUp.password({ emailAddress, password }))
        check(await signUp.verifications.sendEmailCode())
        setCode("")
        setStep("code")
        return
      }
      check(await signIn.password({ emailAddress, password }))
      await finishSignIn()
    })

  const emailCode = () =>
    run("email", async () => {
      check(await signIn.emailCode.sendCode({ emailAddress: email.trim() }))
      setCode("")
      setStep("code")
    })

  const verify = () =>
    run("verify", async () => {
      const value = code.trim()
      if (mode === "sign-up") {
        check(await signUp.verifications.verifyEmailCode({ code: value }))
        return finishSignUp()
      }
      if (signIn.status === "needs_client_trust" || signIn.status === "needs_second_factor")
        check(await signIn.mfa.verifyEmailCode({ code: value }))
      else check(await signIn.emailCode.verifyCode({ code: value }))
      await finishSignIn()
    })

  const forgot = () =>
    run("reset", async () => {
      check(await signIn.create({ identifier: email.trim() }))
      check(await signIn.resetPasswordEmailCode.sendCode())
      setCode("")
      setPassword("")
      setStep("reset")
    })

  const reset = () =>
    run("verify", async () => {
      if (signIn.status !== "needs_new_password")
        check(await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() }))
      check(await signIn.resetPasswordEmailCode.submitPassword({ password }))
      await finishSignIn()
    })

  function restart() {
    setStep("account")
    setCode("")
    setPassword("")
    setError("")
    void signIn.reset()
    void signUp.reset()
  }

  const failure = error ? (
    <Text tone="destructive" accessibilityLiveRegion="assertive">
      {error}
    </Text>
  ) : null
  const valid = /^\S+@\S+\.\S+$/.test(email.trim())
  const codeField = (
    <Field
      label="Verification code"
      value={code}
      onChangeText={setCode}
      keyboardType="number-pad"
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      maxLength={6}
      autoFocus
    />
  )

  if (step !== "account") {
    return (
      <Screen title={step === "reset" ? "Reset password" : "Check your email"} onBack={restart}>
        <View style={{ gap: 18 }}>
          <Text>Enter the code we sent to {email.trim()}.</Text>
          {codeField}
          {step === "reset" && (
            <Field
              label="New password (at least 8 characters)"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
            />
          )}
          {failure}
          <Button
            title={step === "reset" ? "Save password" : "Continue"}
            loading={busy === "verify"}
            disabled={!!busy || code.trim().length < 6 || (step === "reset" && password.length < 8)}
            onPress={() => void (step === "reset" ? reset() : verify())}
          />
        </View>
      </Screen>
    )
  }

  return (
    <Screen title="Your account">
      <View style={{ gap: 18 }}>
        <View style={{ alignItems: "center" }}>
          <Mochi pose="hello" width={120} />
        </View>
        <UnderlineTabs
          label="Account access"
          value={mode}
          onChange={(value) => {
            setMode(value)
            setError("")
          }}
          options={[
            { value: "sign-in", label: "Sign in" },
            { value: "sign-up", label: "Sign up" },
          ]}
        />
        <Button
          title="Continue with Google"
          variant="outline"
          loading={busy === "oauth_google"}
          disabled={!!busy}
          onPress={() => void provider("oauth_google")}
        />
        <Button
          title="Continue with GitHub"
          variant="outline"
          loading={busy === "oauth_github"}
          disabled={!!busy}
          onPress={() => void provider("oauth_github")}
        />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
        />
        <Field
          label={mode === "sign-up" ? "Password (at least 8 characters)" : "Password"}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        />
        {failure}
        <Button
          title={mode === "sign-in" ? "Sign in" : "Create account"}
          loading={busy === "submit"}
          disabled={!!busy || !valid || password.length < 8}
          onPress={() => void submit()}
        />
        {mode === "sign-in" && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
            <Button
              title="Email me a code"
              variant="ghost"
              loading={busy === "email"}
              disabled={!!busy || !valid}
              onPress={() => void emailCode()}
            />
            <Button
              title="Forgot password"
              variant="ghost"
              loading={busy === "reset"}
              disabled={!!busy || !valid}
              onPress={() => void forgot()}
            />
          </View>
        )}
      </View>
    </Screen>
  )
}
