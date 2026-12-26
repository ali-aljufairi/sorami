import { useEffect } from "react"
import { useAuth } from "@clerk/expo"
import { usePathname } from "expo-router"
import * as z from "zod"
import { readPreference, usePreference, writePreference } from "@/lib/preferences"
import { studyActivities } from "@/lib/shortcuts/activities"
import {
  rankItems,
  recentShortcuts,
  rememberVisit,
  shortcutLimit,
  togglePin,
  visitedActivity,
} from "@/lib/shortcuts/order"

const defaultOrder = studyActivities.map((option) => option.type)
const ids = z
  .array(z.enum(defaultOrder))
  .max(studyActivities.length)
  .transform((values): string[] => [...new Set(values)])
const pinnedIds = ids.transform((values) => values.slice(0, shortcutLimit))
const orderIds = z.array(z.string())

export function useRecordStudyVisit() {
  const { userId } = useAuth()
  const path = usePathname()
  useEffect(() => {
    if (!userId) return
    const type = visitedActivity(path, studyActivities)
    if (!type) return
    const recent = readPreference(userId, "recent", ids) ?? []
    if (recent[0] !== type) writePreference(userId, "recent", rememberVisit(recent, type))
  }, [path, userId])
}

export function useStudyShortcuts() {
  const [pinned, setPinned] = usePreference<string[]>("pinned", pinnedIds, [])
  const [history] = usePreference<string[]>("recent", ids, [])
  return {
    pinned,
    recent: recentShortcuts(history, pinned),
    full: pinned.length >= shortcutLimit,
    toggle: (type: string) => setPinned(togglePin(pinned, type)),
  }
}

export function useActivityOrder() {
  const [order, setOrder] = usePreference("order", orderIds, defaultOrder)
  const options = rankItems(studyActivities, order)
  return {
    options,
    customized: options.some((option, index) => option.type !== defaultOrder[index]),
    setOrder,
    reset: () => setOrder(defaultOrder),
  }
}
