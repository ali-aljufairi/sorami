import { useLocalSearchParams } from "expo-router"
import { QuizStudy } from "@/components/practice/quiz"

export default function QuizSession() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <QuizStudy key={id} />
}
