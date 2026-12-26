import { useState } from "react"
import { ActivityIndicator, Pressable, View } from "react-native"
import { useRouter } from "expo-router"
import { ArrowLeft, Search } from "lucide-react-native"
import { Button, Field, Heading, Row, Text } from "@/components/ui"
import { useYouTubeListing } from "@/hooks/use-clips"
import { youtubeDestination } from "@/lib/clips/youtube"
import { useTheme } from "@/lib/theme"
import type { YouTubeItem, YouTubeQuery } from "@/types/api"

type Results = { query: YouTubeQuery; title: string }

export function YouTubeDiscovery() {
  const theme = useTheme()
  const router = useRouter()
  const [input, setInput] = useState("")
  const [invalid, setInvalid] = useState(false)
  const [views, setViews] = useState<Results[]>([])
  const current = views.at(-1)
  const listing = useYouTubeListing(current?.query)
  const videos = current?.query.kind === "playlist"

  function capture(video: string, title: string, series: string, start: number) {
    router.push({ pathname: "/study/clips/capture", params: { video, title, series, start: String(start) } })
  }
  function search(text: string) {
    const source = youtubeDestination(text)
    setInvalid(!source)
    if (!source) return
    if (source.kind === "video") return capture(source.value, "YouTube video", "", source.start)
    setViews([{ query: source, title: source.kind === "playlist" ? "Playlist" : source.value }])
  }
  function open(query: YouTubeQuery, title: string) {
    setViews((previous) => [...previous, { query, title }])
  }
  function choose(item: YouTubeItem) {
    if (!videos) return open({ kind: "playlist", value: item.id }, item.title)
    capture(item.id, item.title, current?.title === "Playlist" ? item.channel : (current?.title ?? ""), 0)
  }

  return (
    <View style={{ gap: 14 }}>
      <Field
        label="Find a playlist, channel or video"
        placeholder="Anime, @channel or YouTube link"
        value={input}
        maxLength={1000}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        error={invalid ? "Enter a playlist name, @channel or a YouTube link." : undefined}
        onChangeText={(text) => {
          setInput(text)
          setInvalid(false)
        }}
        onSubmitEditing={() => search(input)}
      />
      <Button title="Search YouTube" icon={Search} onPress={() => search(input)} />
      {!current && (
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 16 }}
        >
          <Button
            title="Try @NetflixAnime"
            variant="ghost"
            onPress={() => {
              setInput("@NetflixAnime")
              search("@NetflixAnime")
            }}
          />
          <Button
            title="Enter times manually"
            variant="ghost"
            onPress={() => router.push("/study/clips/capture")}
          />
        </View>
      )}
      {current && (
        <View>
          <Heading size="lg">{current.title}</Heading>
          <Button
            title={views.length > 1 ? "Back" : "Clear results"}
            icon={ArrowLeft}
            variant="ghost"
            style={{ alignSelf: "flex-start" }}
            onPress={() => setViews(views.slice(0, -1))}
          />
          {listing.isPending ? (
            <ActivityIndicator
              color={theme.primary}
              accessibilityLabel="Looking on YouTube"
              style={{ margin: 24 }}
            />
          ) : !listing.data ? (
            <View style={{ gap: 10 }}>
              <Text accessibilityRole="alert">
                Couldn’t load YouTube results. Check the channel or playlist, try again later or use a video
                link.
              </Text>
              <Button
                title="Try again"
                variant="outline"
                loading={listing.isFetching}
                onPress={() => void listing.refetch()}
              />
            </View>
          ) : !listing.data.items.length ? (
            <Text>
              {videos
                ? "No public videos on this page can be embedded."
                : "No public playlists found. Try another search or a channel handle."}
            </Text>
          ) : (
            listing.data.items.map((item, i) => (
              <View key={item.id + i}>
                <Row title={item.title} detail={item.channel} onPress={() => choose(item)} />
                {item.channel_id && current.query.kind === "search" ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => open({ kind: "channel", value: item.channel_id }, item.channel)}
                    style={{ minHeight: 48, justifyContent: "center" }}
                  >
                    <Text size="sm" tone="primary">
                      More from {item.channel}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ))
          )}
          {listing.data?.next ? (
            <Button
              title="Next page"
              variant="outline"
              style={{ marginTop: 12 }}
              onPress={() => open({ ...current.query, page: listing.data.next }, current.title)}
            />
          ) : null}
        </View>
      )}
    </View>
  )
}
