import { useEffect } from "react"
import { Platform } from "react-native"
import { useAuth, useClerk } from "@clerk/expo"
import * as Notifications from "expo-notifications"
import { useRouter } from "expo-router"
import * as z from "zod"
import { usePreference } from "./preferences"

const identifier = "sorami-daily-study"
const channelId = "study-reminders"
const reminder = z.object({
  enabled: z.boolean(),
  hour: z.int().min(0).max(23),
  minute: z.int().min(0).max(59),
})
export type Reminder = z.infer<typeof reminder>
const fallback: Reminder = { enabled: false, hour: 19, minute: 0 }

export const useReminderPreference = () => usePreference("study-reminder", reminder, fallback)

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
})

let work: Promise<unknown> = Promise.resolve()

function enqueue<T>(task: () => Promise<T>) {
  const next = work.then(task)
  work = next.catch(() => {})
  return next
}

async function prepareChannel() {
  if (Platform.OS !== "android") return
  await Notifications.setNotificationChannelAsync(channelId, {
    name: "Study reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
  })
}

export async function requestReminderPermission() {
  await prepareChannel()
  const current = await Notifications.getPermissionsAsync()
  if (current.granted || !current.canAskAgain) return current.granted
  const result = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  })
  return result.granted
}

export function cancelReminder() {
  return enqueue(() => Notifications.cancelScheduledNotificationAsync(identifier))
}

export function syncReminder({ enabled, hour, minute }: Reminder) {
  return enqueue(async () => {
    const allowed = enabled && (await Notifications.getPermissionsAsync()).granted
    if (!allowed) {
      await Notifications.cancelScheduledNotificationAsync(identifier)
      return false
    }
    await prepareChannel()
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title: "Time to study Japanese", body: "Open Sorami to see your reviews.", sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId },
    })
    return true
  })
}

let watching = false

export function useStudyReminder() {
  const { isLoaded, userId } = useAuth()
  const clerk = useClerk()
  const router = useRouter()
  const [{ enabled, hour, minute }] = useReminderPreference()
  const response = Notifications.useLastNotificationResponse()

  useEffect(() => {
    if (watching) return
    watching = true
    clerk.addListener(({ user }) => {
      if (user === null) void cancelReminder().catch(() => {})
    })
  }, [clerk])

  useEffect(() => {
    if (!isLoaded) return
    void syncReminder({ enabled: !!userId && enabled, hour, minute }).catch(() => {})
  }, [isLoaded, userId, enabled, hour, minute])

  useEffect(() => {
    if (
      !userId ||
      response?.notification.request.identifier !== identifier ||
      response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
    )
      return
    Notifications.clearLastNotificationResponse()
    router.navigate("/srs-review")
  }, [response, router, userId])
}
