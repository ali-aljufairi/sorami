import { useCallback, useState } from "react"
import { useAuth } from "@clerk/expo"
import * as z from "zod"
import { readPreference, removePreference, writePreference } from "@/lib/preferences"

const text = z.string()

export function useDraft(name: string) {
  const { userId } = useAuth()
  const [value, setValue] = useState(() => (userId && readPreference(userId, name, text)) || "")
  const update = useCallback(
    (next: string) => {
      setValue(next)
      if (!userId) return
      if (next) writePreference(userId, name, next)
      else removePreference(userId, name)
    },
    [name, userId],
  )
  return [value, update] as const
}
