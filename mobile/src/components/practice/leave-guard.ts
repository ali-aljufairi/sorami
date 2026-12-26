import { useState } from "react"
import { Alert } from "@/lib/alert"
import { usePreventRemove } from "expo-router"

export function useLeaveGuard(active: boolean, message: string, intercept?: () => void) {
  const [leaving, setLeaving] = useState(false)
  usePreventRemove(active && !leaving, ({ repeat }) => {
    if (intercept) return intercept()
    Alert.alert("Leave this set?", message, [
      { text: "Keep studying", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => {
          setLeaving(true)
          repeat()
        },
      },
    ])
  })
}
