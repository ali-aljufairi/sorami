import type { ReactNode } from "react"
import { Pressable, View } from "react-native"
import { AudioButton } from "@/components/audio-button"
import { Facts, Text } from "@/components/ui"
import { entryAudioText, entryMeaning, entryPart, entryTerm, type Entry } from "@/lib/library/entries"
import { useTheme } from "@/lib/theme"
import { TranslationToggle, useTranslations } from "./translation"

export function EntryTerm({ entry, size }: { entry: Entry; size: number }) {
  return (
    <Text ja weight="bold" size={size}>
      {entryTerm(entry)}
    </Text>
  )
}

export function entryFacts(entry: Entry) {
  const kanji = entry.kind === "kanji" ? entry.item : undefined
  const part = entryPart(entry) || entry.kind
  return [
    entry.item.jlpt ? "N" + entry.item.jlpt : "",
    part.charAt(0).toUpperCase() + part.slice(1),
    kanji?.stroke_count ? kanji.stroke_count + (kanji.stroke_count === 1 ? " stroke" : " strokes") : "",
    kanji?.frequency ? "Rank " + kanji.frequency.toLocaleString() : "",
  ].filter(Boolean)
}

function readings(entry: Entry) {
  if (entry.kind === "word") {
    const { kana, romaji } = entry.item
    return [kana !== entryTerm(entry) ? kana : "", romaji]
  }
  return [
    entry.item.onyomi ? "音 " + entry.item.onyomi : "",
    entry.item.kunyomi ? "訓 " + entry.item.kunyomi : "",
  ]
}

export function EntryRow({
  entry,
  onPress,
  children,
}: {
  entry: Entry
  onPress: () => void
  children?: ReactNode
}) {
  const theme = useTheme()
  const { hidden, visible, show } = useTranslations()
  const reading = readings(entry).filter(Boolean)
  const meaning = entryMeaning(entry)
  const facts = entryFacts(entry)
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: theme.border }}
    >
      <View style={{ flex: 1 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[entryTerm(entry), ...reading, visible ? meaning : "", ...facts]
            .filter(Boolean)
            .join(", ")}
          onPress={onPress}
          android_ripple={{ color: theme.sky + "33" }}
          style={({ pressed }) => ({
            paddingVertical: 12,
            paddingRight: 8,
            gap: 2,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <EntryTerm entry={entry} size={24} />
          <Facts ja size="sm" tone="mutedForeground" items={reading} />
          {visible && !!meaning && <Text numberOfLines={3}>{meaning}</Text>}
          <Facts size="sm" tone="mutedForeground" items={facts} />
        </Pressable>
        {hidden && !!meaning && <TranslationToggle visible={visible} onChange={show} />}
      </View>
      <AudioButton text={entryAudioText(entry)} audioPath={entry.item.audio_path} />
      {children}
    </View>
  )
}
