import { useEffect } from "react"
import { AccessibilityInfo, Pressable, View } from "react-native"
import { Check, RotateCcw, X } from "lucide-react-native"
import type { Feedback } from "@/hooks/use-word-builder"
import { radius, useTheme } from "@/lib/theme"
import type { Slots } from "@/lib/word-builder/game"
import type { Kanji } from "@/types/api"
import { useHideEnglish } from "@/components/library/translation"
import { Text } from "@/components/ui"

const icons = { correct: Check, wrong: X, repeated: RotateCcw, ready: Check }

function message({ result, text, word }: Feedback, hideEnglish: boolean) {
  if (word) return [word.kanji, word.kana, !hideEnglish && word.english].filter(Boolean).join("　")
  if (result === "repeated") return `You already found ${text}. Try a different word.`
  if (result === "wrong") return `${text} isn’t in this set. Try another combination.`
  return text
}

type Props = { slots: Slots<Kanji>; feedback?: Feedback; onRemove: (index: number) => void }

export function WordSlots({ slots, feedback, onRemove }: Props) {
  const theme = useTheme()
  const hideEnglish = useHideEnglish()
  const text = feedback ? message(feedback, hideEnglish) : ""
  const Icon = feedback ? icons[feedback.result] : undefined
  useEffect(() => {
    if (text) AccessibilityInfo.announceForAccessibility(text)
  }, [feedback, text])
  return (
    <View style={{ backgroundColor: theme.blue, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {slots.map((tile, index) => (
          <Pressable
            key={index}
            accessibilityRole="button"
            accessibilityLabel={tile ? "Remove " + tile.character : "Empty slot " + (index + 1)}
            disabled={!tile}
            onPress={() => onRemove(index)}
            style={{
              flex: 1,
              height: 76,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radius,
              backgroundColor: "#ffffff29",
            }}
          >
            <Text ja size={34} maxFontSizeMultiplier={1.2} style={{ color: "#ffffff" }}>
              {tile?.character ?? ""}
            </Text>
            {tile && <X size={14} color="#ffffff" style={{ position: "absolute", top: 4, right: 4 }} />}
          </Pressable>
        ))}
      </View>
      <View style={{ minHeight: 26, flexDirection: "row", alignItems: "center", gap: 8 }}>
        {Icon && <Icon size={18} color="#ffffff" />}
        <Text ja={!!feedback} size={15} weight="medium" style={{ color: "#ffffff", flex: 1 }}>
          {text || "Tap two to four kanji to form a word."}
        </Text>
      </View>
    </View>
  )
}
