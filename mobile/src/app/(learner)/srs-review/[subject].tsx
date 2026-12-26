import { Redirect, useLocalSearchParams } from "expo-router"
import { Practice } from "@/components/practice/practice"

const subjects = { vocabulary: "words", kanji: "kanji", grammar: "grammar", reading: "reading" } as const

export default function SubjectReview() {
  const { subject } = useLocalSearchParams<{ subject: string }>()
  if (!Object.hasOwn(subjects, subject)) return <Redirect href="/srs-review" />
  return <Practice key={subject} subject={subjects[subject as keyof typeof subjects]} review />
}
