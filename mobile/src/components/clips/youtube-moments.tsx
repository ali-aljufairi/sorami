import { FlatList, View } from "react-native"
import { Alert } from "@/lib/alert"
import { openBrowserAsync } from "expo-web-browser"
import { Trash2 } from "lucide-react-native"
import { ReadingText } from "@/components/reading-text"
import { Button, Facts, Failed, Heading, IconButton, Loading, Screen, Text } from "@/components/ui"
import { useMomentChanges, useMoments } from "@/hooks/use-clips"
import { clock } from "@/lib/clips/youtube"
import { siteUrl } from "@/lib/config"
import { gutter, useTheme } from "@/lib/theme"
import type { YouTubeMoment } from "@/types/api"
import { YouTubeDiscovery } from "./youtube-discovery"

const open = (url: string) => void openBrowserAsync(url).catch(() => {})

function MomentRow({
  moment,
  busy,
  onRemove,
}: {
  moment: YouTubeMoment
  busy: boolean
  onRemove: () => void
}) {
  const theme = useTheme()
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderColor: theme.border,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <ReadingText text={moment.japanese} weight="semibold" />
        <Facts
          size="sm"
          tone="mutedForeground"
          items={[moment.series, `${clock(moment.start_ms)} to ${clock(moment.end_ms)}`]}
        />
      </View>
      <IconButton
        icon={Trash2}
        label={"Remove " + moment.japanese}
        color={theme.destructive}
        disabled={busy}
        onPress={onRemove}
      />
    </View>
  )
}

export function YouTubeMoments() {
  const moments = useMoments()
  const { remove } = useMomentChanges()
  const list = moments.data?.moments ?? []
  const full = !!moments.data && list.length >= moments.data.max

  function confirmRemoval(moment: YouTubeMoment) {
    Alert.alert("Remove this moment?", moment.japanese, [
      { text: "Keep", style: "cancel" },
      { text: "Remove moment", style: "destructive", onPress: () => remove.mutate(moment.id) },
    ])
  }

  return (
    <Screen title="YouTube" scroll={false} padded={false}>
      <FlatList
        data={list}
        keyExtractor={(moment) => String(moment.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 20, paddingBottom: 40 }}
        renderItem={({ item }) => (
          <MomentRow moment={item} busy={remove.isPending} onRemove={() => confirmRemoval(item)} />
        )}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 8 }}>
            {full ? (
              <Text tone="mutedForeground">You’ve saved as many moments as Sorami allows.</Text>
            ) : (
              <YouTubeDiscovery />
            )}
            <Heading size="lg" style={{ marginTop: 14 }}>
              Saved moments
            </Heading>
            {remove.isError && (
              <Text tone="destructive" accessibilityRole="alert">
                Couldn’t remove that moment. Try again.
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          moments.isPending ? (
            <Loading label="Loading your moments…" />
          ) : moments.isError ? (
            <Failed
              message="Couldn’t load your moments. Check your connection and try again."
              onRetry={() => void moments.refetch()}
            />
          ) : (
            <Text tone="mutedForeground">No saved moments</Text>
          )
        }
        ListFooterComponent={
          <View style={{ marginTop: 24 }}>
            <Text size="sm" tone="mutedForeground">
              By using YouTube practice, you agree to the YouTube terms and Sorami privacy policy.
            </Text>
            <View style={{ flexDirection: "row", gap: 16 }}>
              <Button
                title="YouTube terms"
                variant="ghost"
                onPress={() => open("https://www.youtube.com/t/terms")}
              />
              <Button title="Privacy policy" variant="ghost" onPress={() => open(siteUrl + "/privacy")} />
            </View>
          </View>
        }
      />
    </Screen>
  )
}
