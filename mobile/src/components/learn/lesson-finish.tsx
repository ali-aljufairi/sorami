import { View } from "react-native"
import { useAuth } from "@clerk/expo"
import { useRouter } from "expo-router"
import { ArrowRight, RotateCcw } from "lucide-react-native"
import { Mochi } from "@/components/mochi"
import { Button, Heading, Row, Text } from "@/components/ui"
import { freeLessonHistoryNotice, lessons, type IntroLesson } from "@/lib/intro-lessons"
import { useTheme } from "@/lib/theme"
import { Listen } from "./listen"

export function LessonFinish({
  lesson,
  missed,
  english,
  onBrowse,
  onLesson,
}: {
  lesson: IntroLesson
  missed: number[]
  english: boolean
  onBrowse: () => void
  onLesson: (slug: string) => void
}) {
  const theme = useTheme()
  const router = useRouter()
  const { isSignedIn } = useAuth()
  const { words, level, slug } = lesson
  const next = lessons[lessons.indexOf(lesson) + 1]
  return (
    <View>
      <View style={{ alignItems: "center", gap: 8, paddingBottom: 20 }}>
        <Mochi pose="cheer" width={190} />
        <Heading center>Lesson complete</Heading>
        <Text center size="lg">
          {words.length - missed.length} of {words.length} right on your first try.
        </Text>
        <Text center size="sm" tone="mutedForeground">
          {freeLessonHistoryNotice}
        </Text>
      </View>
      {missed.length > 0 && (
        <View style={{ paddingBottom: 20 }}>
          <Heading size="lg">Practice again</Heading>
          {missed.map((index) => (
            <View
              key={index}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                paddingVertical: 6,
                borderBottomWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text ja weight="bold" size="xl">
                {words[index][0]}
              </Text>
              <Text style={{ flex: 1 }}>{!level || english ? words[index][2] : words[index][1]}</Text>
              <Listen slug={slug} index={index} term={words[index][0]} />
            </View>
          ))}
        </View>
      )}
      {next && <Row title={"Try the " + next.name + " sample"} onPress={() => onLesson(next.slug)} />}
      <Row title="All free lessons" onPress={onBrowse} />
      {isSignedIn && <Row title="Courses" onPress={() => router.push("/study/courses")} />}
    </View>
  )
}

export function LessonNextStep({ lesson, onRepeat }: { lesson: IntroLesson; onRepeat: () => void }) {
  const theme = useTheme()
  const router = useRouter()
  const { isSignedIn } = useAuth()
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Button title="Repeat" icon={RotateCcw} variant="outline" onPress={onRepeat} />
      <Button
        title={isSignedIn ? "Go to Today" : "Set a daily goal"}
        variant="sun"
        style={{ flex: 1 }}
        trailing={<ArrowRight size={19} color={theme.ink} />}
        onPress={() => {
          if (isSignedIn) return router.dismissTo("/dashboard")
          router.push({
            pathname: "/sign-in",
            params: { mode: "sign-up", redirect_url: "/onboarding?course=" + lesson.slug + "&completed=1" },
          })
        }}
      />
    </View>
  )
}
