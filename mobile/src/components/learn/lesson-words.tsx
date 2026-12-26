import { View } from "react-native"
import { TranslationToggle, type useTranslations } from "@/components/library/translation"
import { Mochi } from "@/components/mochi"
import { Heading, Text } from "@/components/ui"
import type { IntroLesson } from "@/lib/intro-lessons"
import { useTheme } from "@/lib/theme"
import { Listen } from "./listen"

export function LessonWords({
  lesson,
  translations: { hidden, visible, show },
}: {
  lesson: IntroLesson
  translations: ReturnType<typeof useTranslations>
}) {
  const theme = useTheme()
  const { slug, level, words } = lesson
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 10 }}>
        <Heading style={{ flex: 1 }}>{lesson.heading}</Heading>
        <Mochi pose="hello" width={96} />
      </View>
      {hidden && <TranslationToggle visible={visible} onChange={show} />}
      {words.map(([term, sound, answer, example, meaning], index) => (
        <View
          key={term}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 14,
            borderTopWidth: 1,
            borderColor: theme.border,
          }}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14 }}>
              <Text ja weight="bold" size={level ? 30 : 40}>
                {term}
              </Text>
              <View>
                {!!level && (
                  <Text ja size="sm" tone="primary">
                    {sound}
                  </Text>
                )}
                {(!level || visible) && (
                  <Text weight="semibold" size={level ? "base" : "xl"}>
                    {answer}
                  </Text>
                )}
              </View>
            </View>
            <Text ja>{example}</Text>
            {visible && (
              <Text size="sm" tone="mutedForeground">
                {meaning}
              </Text>
            )}
          </View>
          <Listen slug={slug} index={index} term={term} size={26} />
        </View>
      ))}
    </>
  )
}
