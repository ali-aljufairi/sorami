import { useRef, useState } from "react"
import { Pressable, ScrollView, type ScrollViewInstance, View } from "react-native"
import { Check, Highlighter } from "lucide-react-native"
import * as z from "zod"
import { ReadingText } from "@/components/reading-text"
import { Button, Text, toast } from "@/components/ui"
import {
  maxHighlights,
  overlaps,
  passageKey,
  passageLines,
  passageSentences,
  toggleHighlight,
  type HighlightRange,
  type targetBlank,
} from "@/lib/practice/passage"
import { usePreference } from "@/lib/preferences"
import { useTheme } from "@/lib/theme"

const saved = z.array(z.tuple([z.int().nonnegative(), z.int().positive()])).max(maxHighlights)

function Sentences({
  text,
  marks,
  onToggle,
}: {
  text: string
  marks: HighlightRange[]
  onToggle: (range: HighlightRange) => void
}) {
  const theme = useTheme()
  return passageSentences(text).map(({ text: sentence, range }) => {
    const on = overlaps(marks, ...range)
    return (
      <Pressable
        key={range[0]}
        accessibilityRole="checkbox"
        accessibilityLabel={sentence}
        accessibilityLanguage="ja-JP"
        accessibilityState={{ checked: on }}
        onPress={() => onToggle(range)}
        style={{
          minHeight: 48,
          paddingVertical: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <View style={{ width: 20 }}>{on && <Check size={18} color={theme.primary} />}</View>
        <Text ja style={{ flex: 1, backgroundColor: on ? markColor(theme) : undefined }}>
          {sentence}
        </Text>
      </Pressable>
    )
  })
}

const markColor = (theme: ReturnType<typeof useTheme>) => (theme.dark ? theme.sun + "48" : theme.sun)

export function Passage({ text, target }: { text: string; target: ReturnType<typeof targetBlank> }) {
  const theme = useTheme()
  const [marks, save] = usePreference<HighlightRange[]>(passageKey(text), saved, [])
  const [selecting, setSelecting] = useState(false)
  const scroller = useRef<ScrollViewInstance>(null)
  const height = useRef(0)
  const touched = useRef(false)
  const targetY = useRef<number | undefined>(undefined)

  function showTarget() {
    if (targetY.current !== undefined)
      scroller.current?.scrollTo({ y: Math.max(0, targetY.current - height.current / 3), animated: false })
  }
  function toggle(range: HighlightRange) {
    const next = toggleHighlight(marks, range)
    if (next) save(next)
    else toast("Remove a highlight before adding more.")
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Button
          variant="ghost"
          icon={selecting ? Check : Highlighter}
          title={selecting ? "Done" : "Highlight"}
          accessibilityHint={selecting ? undefined : "Choose sentences to highlight"}
          onPress={() => setSelecting(!selecting)}
        />
        {target && !selecting && <Button variant="ghost" title="Show in passage" onPress={showTarget} />}
      </View>
      <ScrollView
        ref={scroller}
        accessibilityLabel="Passage"
        style={{ flex: 1, borderWidth: 1, borderColor: theme.border }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 10 }}
        onLayout={(event) => {
          height.current = event.nativeEvent.layout.height
          if (!touched.current) showTarget()
        }}
        onScrollBeginDrag={() => {
          touched.current = true
        }}
      >
        {selecting ? (
          <Sentences text={text} marks={marks} onToggle={toggle} />
        ) : (
          passageLines(text).map((line) => {
            const end = line.start + line.text.length
            const holdsTarget = !!target && target.start >= line.start && target.start < end
            return (
              <View
                key={line.start}
                style={{ minHeight: line.text.trim() ? undefined : 12 }}
                onLayout={
                  holdsTarget
                    ? ({ nativeEvent: { layout } }) => {
                        targetY.current =
                          layout.y + (layout.height * (target.start - line.start)) / line.text.length
                        if (!touched.current) showTarget()
                      }
                    : undefined
                }
              >
                {!!line.text.trim() && (
                  <ReadingText
                    text={line.text}
                    size={18}
                    highlight={(offset, length) => {
                      const from = line.start + offset
                      if (target && target.start < from + length && target.end > from)
                        return theme.dark ? theme.blue : theme.sky
                      return overlaps(marks, from, from + length) ? markColor(theme) : undefined
                    }}
                  />
                )}
              </View>
            )
          })
        )}
      </ScrollView>
    </View>
  )
}
