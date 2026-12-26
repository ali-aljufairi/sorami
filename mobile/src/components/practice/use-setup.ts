import { useAuth } from "@clerk/expo"
import { useQuery } from "@tanstack/react-query"
import { useApi } from "@/hooks/use-api"
import { cardFields, type Preferences } from "@/lib/practice/preferences"
import type { Subject } from "@/lib/practice/session"

export type SetupContext = { subject: Subject; review: boolean; courses: boolean; draft: Preferences }

export function useSetup({ subject, review, courses, draft: p }: SetupContext) {
  const api = useApi()
  const { userId } = useAuth()
  const words = !review && subject === "words"
  const allowGroup = !review && !courses && (subject === "kanji" || (words && p.course === null))
  const fields = subject === "words" || subject === "kanji" ? cardFields[subject] : undefined
  const automatic = review && p.automaticReview

  const courseList = useQuery({
    queryKey: ["courses", userId],
    queryFn: () => api.flashcardsV2.courses(),
    enabled: words && !!userId,
    retry: false,
  })
  const unitList = useQuery({
    queryKey: ["units", userId, p.course],
    queryFn: () => api.flashcardsV2.units(p.course!),
    enabled: words && !!userId && p.course !== null,
    retry: false,
  })
  const groupList = useQuery({
    queryKey: ["groups", userId],
    queryFn: async ({ signal }) => {
      const groups = await api.group.getGroups(signal)
      if (!Array.isArray(groups)) throw new Error("Invalid group list")
      return groups
    },
    enabled: allowGroup && !!userId,
    staleTime: 60_000,
    retry: false,
  })

  const available = (courseList.data ?? []).filter((course) => courses || course.level === p.level)
  const invalidFields =
    !!fields &&
    !automatic &&
    (!p.ask.some(Boolean) || !p.show.some(Boolean) || p.ask.some((ask, i) => ask && p.show[i]))
  const staleCourse = words && p.course !== null && !available.some((course) => course.id === p.course)
  const staleUnit = words && p.unit !== null && !(unitList.data ?? []).some((unit) => unit.id === p.unit)
  const staleGroup =
    allowGroup && p.group !== null && !(groupList.data ?? []).some((group) => Number(group.id) === p.group)

  return {
    words,
    allowGroup,
    fields,
    automatic,
    courseList,
    unitList,
    groupList,
    available,
    invalidFields,
    staleCourse,
    staleUnit,
    staleGroup,
    blocked: invalidFields || (courses && p.course === null) || staleCourse || staleUnit || staleGroup,
  }
}

export type SetupState = ReturnType<typeof useSetup>
