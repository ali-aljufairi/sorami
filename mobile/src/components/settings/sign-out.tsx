import { useState } from "react"
import { Alert } from "@/lib/alert"
import { useClerk } from "@clerk/expo"
import { LogOut } from "lucide-react-native"
import { Button, toast } from "@/components/ui"
import { cancelReminder } from "@/lib/reminders"

export function SignOut() {
  const { signOut } = useClerk()
  const [busy, setBusy] = useState(false)

  async function leave() {
    setBusy(true)
    try {
      await signOut()
      await cancelReminder().catch(() => {})
    } catch {
      toast("Couldn’t sign out. Please try again.", { error: true })
      setBusy(false)
    }
  }

  return (
    <Button
      title={busy ? "Signing out…" : "Sign out"}
      variant="outline"
      icon={LogOut}
      loading={busy}
      style={{ marginTop: 28 }}
      onPress={() =>
        Alert.alert("Sign out of Sorami?", "Your study progress stays saved to your account.", [
          { text: "Cancel", style: "cancel" },
          { text: "Sign out", style: "destructive", onPress: () => void leave() },
        ])
      }
    />
  )
}
