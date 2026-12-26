import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { ArrowRight } from "lucide-react-native"
import { CompletionMarker } from "@/components/learn/completion-marker"
import { Listen } from "@/components/learn/listen"
import { Mochi } from "@/components/mochi"
import { Button, Heading, Screen, Text, UnderlineTabs } from "@/components/ui"
import { lessons } from "@/lib/intro-lessons"
import { useLastIntroduction } from "@/lib/library/completion"
import { radius, useTheme } from "@/lib/theme"

const options = lessons.map((lesson) => ({
  value: lesson.slug,
  label: lesson.level ? "N" + lesson.level : lesson.name,
}))

export default function Learn() {
  const theme = useTheme()
  const router = useRouter()
  const last = useLastIntroduction()
  const [slug, setSlug] = useState(
    () => (lessons[lessons.findIndex((lesson) => lesson.slug === last?.slug) + 1] ?? lessons[0]).slug,
  )
  const lesson = lessons.find((candidate) => candidate.slug === slug) ?? lessons[0]
  const [term, sound, meaning] = lesson.words[0]
  const light = { color: "#ffffff" }
  return (
    <Screen
      title="Free lessons"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      footer={
        <Button
          title={"Try " + (lesson.level ? lesson.name : "hiragana")}
          variant="sun"
          trailing={<ArrowRight size={19} color={theme.ink} />}
          onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: lesson.slug } })}
        />
      }
    >
      <UnderlineTabs label="Japanese level" options={options} value={lesson.slug} onChange={setSlug} />
      <View
        style={{
          marginTop: 18,
          padding: 20,
          minHeight: 176,
          borderRadius: radius,
          backgroundColor: theme.deepBlue,
          flexDirection: "row",
          alignItems: "center",
          gap: 16,
        }}
      >
        <Text ja weight="bold" size={term.length > 2 ? 48 : 68} style={light} maxFontSizeMultiplier={1.2}>
          {term}
        </Text>
        <View style={{ flex: 1 }}>
          {sound !== term && (
            <Text ja size="lg" style={light}>
              {sound}
            </Text>
          )}
          <Text weight="bold" size="xl" style={light}>
            {meaning}
          </Text>
        </View>
        <Listen key={lesson.slug} slug={lesson.slug} index={0} term={term} size={30} color="#ffffff" />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 18 }}>
        <View style={{ flex: 1, gap: 8 }}>
          <Heading size="xl">{lesson.heading}</Heading>
          <CompletionMarker slug={lesson.slug} />
        </View>
        <Mochi pose="hello" width={104} alt="Mochi waves hello" />
      </View>
    </Screen>
  )
}
