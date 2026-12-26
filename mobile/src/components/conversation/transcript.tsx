import { useRef, type ReactElement } from "react"
import { FlatList, View, type FlatListInstance } from "react-native"
import { Text } from "@/components/ui"
import type { TranscriptMessage } from "@/lib/conversation/call-session"
import { gutter, useTheme } from "@/lib/theme"

function Line({ message }: { message: TranscriptMessage }) {
  const theme = useTheme()
  const learner = message.role === "user"
  return (
    <View style={{ borderBottomWidth: 1, borderColor: theme.border, paddingVertical: 12, gap: 3 }}>
      <Text size="sm" weight="semibold" tone={learner ? "primary" : "success"}>
        {learner ? "You" : "AI partner"}
      </Text>
      <Text ja size="lg" selectable tone={message.partial ? "mutedForeground" : "foreground"}>
        {message.text + (message.partial ? "…" : "")}
      </Text>
    </View>
  )
}

export function Transcript({
  messages,
  live,
  header,
}: {
  messages: TranscriptMessage[]
  live?: boolean
  header?: ReactElement
}) {
  const list = useRef<FlatListInstance>(null)
  const follow = useRef(true)
  return (
    <FlatList
      ref={list}
      style={{ flex: 1 }}
      data={messages}
      keyExtractor={(message) => message.id}
      renderItem={({ item }) => <Line message={item} />}
      contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 20 }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        live ? undefined : (
          <Text tone="mutedForeground" style={{ paddingVertical: 18 }}>
            No speech was transcribed.
          </Text>
        )
      }
      scrollEventThrottle={100}
      onScroll={({ nativeEvent: { contentSize, contentOffset, layoutMeasurement } }) => {
        follow.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 48
      }}
      onContentSizeChange={() => {
        if (live && follow.current) list.current?.scrollToEnd({ animated: false })
      }}
    />
  )
}
