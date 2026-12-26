import { useEffect, useRef, useState } from "react"
import { View } from "react-native"
import { Alert } from "@/lib/alert"
import { isClerkRuntimeError, useClerk, useReverification, useUser } from "@clerk/expo"
import { Button, Heading, Text, toast } from "@/components/ui"
import { cancelReminder } from "@/lib/reminders"
import { useTheme } from "@/lib/theme"
import { VerifyIdentity } from "./verify-identity"

type Challenge = {
  complete: () => void
  cancel: () => void
  level?: "first_factor" | "second_factor" | "multi_factor"
}

export function DeleteAccount() {
  const theme = useTheme()
  const { user } = useUser()
  const clerk = useClerk()
  const [busy, setBusy] = useState(false)
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const pending = useRef<Challenge | null>(null)
  const remove = useReverification(async () => user?.delete(), {
    onNeedsReverification: ({ complete, cancel, level }) => {
      const next = { complete: () => complete(), cancel, level }
      pending.current = next
      setChallenge(next)
    },
  })
  useEffect(() => () => pending.current?.cancel(), [])

  function settle(action: "complete" | "cancel") {
    const current = pending.current
    pending.current = null
    setChallenge(null)
    current?.[action]()
  }

  async function erase() {
    setBusy(true)
    try {
      const unverified: unknown = await remove()
      if (unverified) throw new Error("Account deletion was not confirmed")
    } catch (error) {
      setBusy(false)
      if (isClerkRuntimeError(error) && error.code === "reverification_cancelled") return
      toast("Couldn’t delete your account. Please try again.", { error: true })
      return
    }
    await cancelReminder().catch(() => {})
    await clerk.setActive({ session: null }).catch(() => clerk.signOut().catch(() => {}))
  }

  if (!user?.deleteSelfEnabled) return null
  return (
    <View style={{ paddingTop: 32, gap: 12 }}>
      <Heading size="lg">Delete account</Heading>
      <Text tone="mutedForeground">
        This permanently removes your Sorami sign-in, and you lose access to your progress. To have saved
        study data erased too, email support@aljufairi.org. Cancel any paid plan first.
      </Text>
      {challenge ? (
        <VerifyIdentity
          level={challenge.level}
          onComplete={() => settle("complete")}
          onCancel={() => settle("cancel")}
        />
      ) : (
        <Button
          title={busy ? "Deleting account…" : "Delete account"}
          variant="outline"
          color={theme.destructive}
          loading={busy}
          onPress={() =>
            Alert.alert("Delete your account?", "You can’t undo this.", [
              { text: "Keep account", style: "cancel" },
              { text: "Delete account", style: "destructive", onPress: () => void erase() },
            ])
          }
        />
      )}
    </View>
  )
}
