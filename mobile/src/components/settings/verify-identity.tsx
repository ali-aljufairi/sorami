import { useEffect, useRef, useState } from "react"
import { View } from "react-native"
import { useSession } from "@clerk/expo"
import { Button, Field, Loading, Text } from "@/components/ui"
import { openSite } from "./links"

type Level = "first_factor" | "second_factor" | "multi_factor"
type Method = { strategy: "email_code"; address: string } | { strategy: "password" }

export function VerifyIdentity({
  level,
  onComplete,
  onCancel,
}: {
  level?: Level
  onComplete: () => void
  onCancel: () => void
}) {
  const { session } = useSession()
  const [method, setMethod] = useState<Method | null>(null)
  const [unsupported, setUnsupported] = useState(false)
  const [value, setValue] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const started = useRef(false)

  useEffect(() => {
    if (!session || started.current) return
    started.current = true
    async function start(current: NonNullable<typeof session>) {
      const verification = await current.startVerification({ level: level ?? "first_factor" })
      const factors = verification.supportedFirstFactors ?? []
      const email = factors.find((factor) => factor.strategy === "email_code")
      if (email?.strategy === "email_code") {
        await current.prepareFirstFactorVerification({
          strategy: "email_code",
          emailAddressId: email.emailAddressId,
        })
        setMethod({ strategy: "email_code", address: email.safeIdentifier })
      } else if (factors.some((factor) => factor.strategy === "password")) {
        setMethod({ strategy: "password" })
      } else setUnsupported(true)
    }
    start(session).catch(() => setUnsupported(true))
  }, [session, level])

  async function confirm() {
    if (!session || !method || !value.trim() || busy) return
    setBusy(true)
    setError("")
    try {
      const result = await session.attemptFirstFactorVerification(
        method.strategy === "password"
          ? { strategy: "password", password: value }
          : { strategy: "email_code", code: value.trim() },
      )
      if (result.status === "complete") return onComplete()
      setUnsupported(true)
    } catch {
      setError(
        method.strategy === "password"
          ? "We couldn’t confirm that password. Check it and try again."
          : "We couldn’t confirm that code. Check it and try again.",
      )
    } finally {
      setBusy(false)
    }
  }

  if (unsupported) {
    return (
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="alert">
          We couldn’t confirm it’s you in the app. You can delete your account on the Sorami website.
        </Text>
        <Button
          title="Open account on the website"
          variant="outline"
          onPress={() => void openSite("/settings/account")}
        />
        <Button title="Cancel" variant="ghost" onPress={onCancel} />
      </View>
    )
  }
  if (!method) return <Loading label="Preparing a security check…" />
  const password = method.strategy === "password"
  return (
    <View style={{ gap: 12 }}>
      <Field
        label={password ? "Password" : `Code sent to ${method.address}`}
        error={error || undefined}
        value={value}
        autoFocus
        secureTextEntry={password}
        keyboardType={password ? "default" : "number-pad"}
        autoComplete={password ? "current-password" : "one-time-code"}
        autoCapitalize="none"
        editable={!busy}
        onSubmitEditing={() => void confirm()}
        onChangeText={(text) => {
          setValue(text)
          setError("")
        }}
      />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Button title="Cancel" variant="outline" disabled={busy} style={{ flex: 1 }} onPress={onCancel} />
        <Button
          title="Confirm"
          variant="destructive"
          loading={busy}
          disabled={!value.trim()}
          style={{ flex: 1 }}
          onPress={() => void confirm()}
        />
      </View>
    </View>
  )
}
