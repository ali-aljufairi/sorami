import { useLocalSearchParams, useRouter } from "expo-router"
import { Lesson } from "@/components/learn/lesson"
import { Button, Message, Screen } from "@/components/ui"
import { getLesson } from "@/lib/intro-lessons"

export default function LessonPage() {
  const router = useRouter()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const lesson = getLesson(slug)
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/learn"))
  if (lesson) return <Lesson key={lesson.slug} lesson={lesson} onLeave={leave} />
  return (
    <Screen title="Free lessons" onBack={leave}>
      <Message title="Lesson not found">
        <Button title="All lessons" onPress={() => router.replace("/learn")} />
      </Message>
    </Screen>
  )
}
