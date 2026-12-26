import { useCallback, useEffect, useState } from "react"
import { AppState, Linking, View } from "react-native"
import { getPermissionsAsync } from "expo-notifications"
import { Button, Select, SwitchRow, Text, toast } from "@/components/ui"
import {
  requestReminderPermission,
  syncReminder,
  useReminderPreference,
  type Reminder,
} from "@/lib/reminders"

const hourLabel = new Intl.DateTimeFormat("en", { hour: "numeric", timeZone: "UTC" })
const hours = Array.from({ length: 24 }, (_, value) => ({
  value,
  label: hourLabel.format(new Date(Date.UTC(2026, 0, 1, value))),
}))
const minutes = Array.from({ length: 12 }, (_, index) => ({
  value: index * 5,
  label: String(index * 5).padStart(2, "0"),
}))

export function ReminderSettings() {
  const [reminder, setReminder] = useReminderPreference()
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)

  const check = useCallback(async () => {
    const { granted } = await getPermissionsAsync()
    setBlocked((previous) => (reminder.enabled ? !granted : previous && !granted))
    if (reminder.enabled && granted) await syncReminder(reminder)
  }, [reminder])

  useEffect(() => {
    if (reminder.enabled) void check().catch(() => {})
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void check().catch(() => {})
    })
    return () => subscription.remove()
  }, [check, reminder.enabled])

  async function save(next: Reminder) {
    setBusy(true)
    try {
      if (next.enabled && !(await requestReminderPermission())) return setBlocked(true)
      await syncReminder(next)
      setBlocked(false)
      setReminder(next)
    } catch {
      toast("Couldn’t update your reminder. Please try again.", { error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View>
      <SwitchRow
        title="Daily study reminder"
        value={reminder.enabled}
        disabled={busy}
        onChange={(enabled) => void save({ ...reminder, enabled })}
      />
      {blocked && (
        <View style={{ paddingVertical: 10, gap: 8 }}>
          <Text size="sm" accessibilityRole="alert">
            Notifications are off for Sorami. Turn them on in your phone’s settings to get reminders.
          </Text>
          <Button title="Open phone settings" variant="outline" onPress={() => void Linking.openSettings()} />
        </View>
      )}
      {reminder.enabled && (
        <View style={{ flexDirection: "row", gap: 12, paddingVertical: 14 }}>
          <View style={{ flex: 1 }}>
            <Select
              label="Reminder hour"
              value={reminder.hour}
              options={hours}
              disabled={busy}
              onChange={(hour) => void save({ ...reminder, hour })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Select
              label="Minutes"
              value={reminder.minute}
              options={minutes}
              disabled={busy}
              onChange={(minute) => void save({ ...reminder, minute })}
            />
          </View>
        </View>
      )}
    </View>
  )
}
