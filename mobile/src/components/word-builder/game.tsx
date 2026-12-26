import { Pressable, useWindowDimensions, View } from "react-native"
import { Alert } from "@/lib/alert"
import { usePreventRemove } from "expo-router"
import { RefreshCw } from "lucide-react-native"
import { useWordBuilderGame } from "@/hooks/use-word-builder"
import { radius, useTheme } from "@/lib/theme"
import { clock } from "@/lib/word-builder/game"
import type { WordBuilderSession } from "@/types/api"
import { useHideEnglish } from "@/components/library/translation"
import { Button, Screen, Text } from "@/components/ui"
import { WordBuilderResults } from "./results"
import { WordSlots } from "./slots"
import { WordList } from "./word-list"

type Props = { session: WordBuilderSession; onComplete: () => void }

export function WordBuilderGame({ session, onComplete }: Props) {
  const theme = useTheme()
  const wide = useWindowDimensions().width >= 700
  const hideEnglish = useHideEnglish()
  const game = useWordBuilderGame(session)

  function discard() {
    Alert.alert("Discard this game?", "You’ll return to the settings.", [
      { text: "Keep game", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: onComplete },
    ])
  }
  usePreventRemove(!game.submission.data, discard)

  if (game.over) return <WordBuilderResults game={game} onDiscard={discard} onComplete={onComplete} />

  return (
    <Screen
      title="Word Builder"
      right={<Button title="Finish game" variant="ghost" style={{ marginRight: 12 }} onPress={game.finish} />}
      footer={
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Clear"
            variant="outline"
            disabled={!game.slots.some(Boolean)}
            onPress={() => game.clear()}
          />
          <Button
            title="Check word"
            style={{ flex: 1 }}
            disabled={game.slots.filter(Boolean).length < 2}
            onPress={game.check}
          />
        </View>
      }
    >
      <View
        style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 16, marginBottom: 12 }}
      >
        <Text
          accessibilityRole="timer"
          accessibilityLabel={"Time left " + clock(game.remaining)}
          size={26}
          weight="bold"
          tone="primary"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {clock(game.remaining)}
        </Text>
        <Text>{game.found.length} found</Text>
      </View>
      <WordSlots slots={game.slots} feedback={game.feedback} onRemove={game.clear} />
      <View style={{ alignItems: "flex-end", marginVertical: 6 }}>
        <Button
          title={game.refresh.isPending ? "Refreshing…" : "New kanji"}
          icon={RefreshCw}
          variant="ghost"
          loading={game.refresh.isPending}
          onPress={game.changeBoard}
        />
      </View>
      {game.refresh.isError && (
        <Text tone="destructive" accessibilityLiveRegion="polite" style={{ marginBottom: 10 }}>
          Couldn’t load more kanji. You can keep playing this set.
        </Text>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {game.kanji.map((tile) => (
          <Pressable
            key={tile.id}
            accessibilityRole="button"
            accessibilityLabel={"Add " + tile.character}
            onPress={() => game.place(tile)}
            android_ripple={{ color: theme.sky + "55" }}
            style={({ pressed }) => ({
              flexBasis: wide ? "15%" : "31%",
              minHeight: 84,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: pressed ? theme.primary : theme.border,
              borderRadius: radius,
              paddingHorizontal: 6,
              paddingVertical: 8,
            })}
          >
            <Text ja size={30} weight="bold">
              {tile.character}
            </Text>
            {game.preferences.show_hints && (
              <>
                {!hideEnglish && !!tile.meanings?.[0] && (
                  <Text size="xs" tone="mutedForeground" center numberOfLines={2}>
                    {tile.meanings[0]}
                  </Text>
                )}
                <Text ja size="xs" tone="mutedForeground" center numberOfLines={2}>
                  {tile.onyomi || tile.kunyomi}
                </Text>
              </>
            )}
          </Pressable>
        ))}
      </View>
      <WordList words={game.found} />
    </Screen>
  )
}
