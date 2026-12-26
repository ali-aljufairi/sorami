import { useAuth } from "@clerk/expo"
import * as z from "zod"
import { getLesson } from "@/lib/intro-lessons"
import { readPreference, removePreference, usePreference, writePreference } from "@/lib/preferences"

const name = "intro-lesson"
const visitor = "visitor"
const slugSchema = z.string()

export const localCompletionLabel = "Last completed on this device"

export function finishSignup(slug: string, userId: string) {
  if (readPreference(visitor, name, slugSchema) !== slug) return
  removePreference(visitor, name)
  writePreference(userId, name, slug)
}

export function useLastIntroduction() {
  const [slug] = usePreference(name, slugSchema, "", visitor)
  return getLesson(slug)
}

export function useRecordLesson() {
  const { userId } = useAuth()
  return (slug: string) => writePreference(userId ?? visitor, name, slug)
}
