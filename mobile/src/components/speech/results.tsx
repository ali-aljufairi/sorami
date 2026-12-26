import { ActivityIndicator, View } from "react-native"
import { Image } from "expo-image"
import { useTheme } from "@/lib/theme"
import { Markdown } from "@/components/markdown"
import { Heading, Text } from "@/components/ui"

function Waiting({ children }: { children: string }) {
  const theme = useTheme()
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 }}
    >
      <ActivityIndicator color={theme.primary} />
      <Text tone="mutedForeground">{children}</Text>
    </View>
  )
}

export function Transcript({ text }: { text: string }) {
  const theme = useTheme()
  return (
    <View style={{ backgroundColor: theme.secondary, padding: 18, gap: 8 }}>
      <Heading size="base" tone="primary">
        Your transcript
      </Heading>
      <Text ja size={20} selectable>
        {text}
      </Text>
    </View>
  )
}

type Props = { analysis: string | null; image: string | null; includeImage: boolean }

export function SpeechResults({ analysis, image, includeImage }: Props) {
  return (
    <View style={{ gap: 26 }}>
      <View style={{ gap: 10 }}>
        <Heading size="xl">Speech feedback</Heading>
        {analysis === null ? (
          <Waiting>Checking your Japanese…</Waiting>
        ) : analysis ? (
          <Markdown>{analysis}</Markdown>
        ) : (
          <Text tone="mutedForeground">Feedback is unavailable for this recording.</Text>
        )}
      </View>
      {includeImage && (
        <View style={{ gap: 10 }}>
          <Heading size="xl">Your scene</Heading>
          {image === null ? (
            <Waiting>Drawing your scene…</Waiting>
          ) : image ? (
            <Image
              source={{ uri: image }}
              cachePolicy="none"
              contentFit="contain"
              accessibilityLabel="Illustration of your spoken description"
              style={{ width: "100%", maxWidth: 480, aspectRatio: 1 }}
            />
          ) : (
            <Text tone="mutedForeground">We couldn’t create an image for this description.</Text>
          )}
        </View>
      )}
    </View>
  )
}
