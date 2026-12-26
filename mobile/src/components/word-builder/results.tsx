import { View } from "react-native"
import { useMochi } from "@/hooks/use-mochi"
import type { useWordBuilderGame } from "@/hooks/use-word-builder"
import { useTheme } from "@/lib/theme"
import { clock } from "@/lib/word-builder/game"
import { LearnerMochi } from "@/components/mochi"
import { Button, Facts, Heading, Screen, Text } from "@/components/ui"
import { WordList } from "./word-list"

type Props = {
  game: ReturnType<typeof useWordBuilderGame>
  onDiscard: () => void
  onComplete: () => void
}

export function WordBuilderResults({ game, onDiscard, onComplete }: Props) {
  const theme = useTheme()
  const { data: score, isPending, isError, variables } = game.submission
  const { found, attempts } = game
  const mochi = useMochi()
  const points = 2 * found.length
  const ink = { color: theme.ink }
  return (
    <Screen
      title="Word Builder"
      footer={
        score ? (
          <Button title="Play again" onPress={onComplete} />
        ) : (
          <View style={{ gap: 10 }}>
            {isError && (
              <Text tone="destructive" accessibilityLiveRegion="assertive">
                We couldn’t confirm the save.
              </Text>
            )}
            <View style={{ flexDirection: "row", gap: 10 }}>
              {isError && <Button title="Discard game" variant="outline" onPress={onDiscard} />}
              <Button
                title={isPending ? "Saving game…" : "Retry save"}
                loading={isPending}
                style={{ flex: 1 }}
                onPress={game.retry}
              />
            </View>
          </View>
        )
      }
    >
      <View
        style={{
          backgroundColor: theme.ice,
          padding: 18,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <View style={{ flex: 1, gap: 4 }}>
          <Heading style={ink}>
            {found.length} {found.length === 1 ? "word" : "words"} in {clock(variables?.time_spent ?? 0)}
          </Heading>
          <Facts
            style={ink}
            items={[
              attempts + (attempts === 1 ? " attempt" : " attempts"),
              !!score && attempts > 0 && Math.round(score.accuracy) + "% accuracy",
            ]}
          />
          {!!score && points > 0 && mochi.isSuccess && (
            <Text weight="semibold" style={ink}>
              +{points} Mochi points
            </Text>
          )}
        </View>
        <LearnerMochi pose="cheer" width={104} />
      </View>
      <WordList words={found} />
    </Screen>
  )
}
