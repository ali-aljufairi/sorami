import type { ReactNode } from "react"
import { ActivityIndicator, View } from "react-native"
import { useTheme } from "@/lib/theme"
import { Mochi } from "@/components/mochi"
import { Button } from "./button"
import { Heading, Text } from "./text"

export function Loading({ label = "Loading…" }: { label?: string }) {
  const theme = useTheme()
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flex: 1, minHeight: 200, alignItems: "center", justifyContent: "center", gap: 12 }}
    >
      <ActivityIndicator color={theme.primary} size="large" />
      <Text tone="mutedForeground">{label}</Text>
    </View>
  )
}

export function Message({
  title,
  body,
  pose = "think",
  children,
}: {
  title: string
  body?: string
  pose?: "hello" | "cheer" | "think"
  children?: ReactNode
}) {
  return (
    <View
      style={{ flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 28, gap: 10 }}
    >
      <Mochi pose={pose} width={170} />
      <Heading size="xl" center>
        {title}
      </Heading>
      {body && (
        <Text tone="mutedForeground" center>
          {body}
        </Text>
      )}
      {children && <View style={{ gap: 10, marginTop: 8, alignSelf: "stretch" }}>{children}</View>}
    </View>
  )
}

export function Failed({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <Message title={message ?? "Couldn’t load this. Check your connection and try again."}>
      {onRetry && <Button title="Try again" variant="outline" onPress={onRetry} />}
    </Message>
  )
}
