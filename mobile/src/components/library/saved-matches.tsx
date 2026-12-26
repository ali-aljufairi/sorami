import { View } from "react-native"
import { useRouter } from "expo-router"
import { BookOpenText, Library } from "lucide-react-native"
import { AudioButton } from "@/components/audio-button"
import { Button, Heading, Loading, Row, Text } from "@/components/ui"
import { useSavedWords, type SavedWord } from "@/hooks/use-library"
import { useTheme } from "@/lib/theme"
import { formatVerbGloss } from "@/lib/verb-gloss"
import { TranslationToggle, useTranslations } from "./translation"

export function SavedMatches({ search }: { search: string }) {
  const router = useRouter()
  const query = useSavedWords(search)
  return (
    <View style={{ marginTop: 10 }}>
      <Row
        title={"Vocabulary for “" + search + "”"}
        icon={Library}
        onPress={() => router.push({ pathname: "/vocabulary", params: { q: search } })}
      />
      <Row
        title={"Grammar for “" + search + "”"}
        icon={BookOpenText}
        onPress={() => router.push({ pathname: "/grammar", params: { q: search } })}
      />
      {query.term && (
        <View style={{ marginTop: 22 }}>
          <Heading size="lg">Your saved words</Heading>
          {query.data ? (
            query.data.items.length ? (
              query.data.items.map((word, index) => <SavedRow key={word.kana + index} word={word} />)
            ) : (
              <Text tone="mutedForeground" style={{ marginTop: 6 }}>
                No saved words match.
              </Text>
            )
          ) : query.isError ? (
            <Button
              title="Couldn’t search your saved words. Try again"
              variant="ghost"
              onPress={() => void query.refetch()}
            />
          ) : (
            <Loading label="Searching…" />
          )}
          {query.data?.hasMore && (
            <Text size="sm" tone="mutedForeground" style={{ marginTop: 10 }}>
              More saved words match. Add another character to narrow the list.
            </Text>
          )}
        </View>
      )}
    </View>
  )
}

function SavedRow({ word }: { word: SavedWord }) {
  const theme = useTheme()
  const { hidden, visible, show } = useTranslations()
  const meaning = word.part_of_speech === "verb" ? formatVerbGloss(word.english) : word.english
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderColor: theme.border,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text ja size="xl" weight="bold">
          {word.kanji || word.kana}
        </Text>
        {!!word.kanji && word.kanji !== word.kana && (
          <Text ja size="sm" tone="mutedForeground">
            {word.kana}
          </Text>
        )}
        {visible && <Text>{meaning}</Text>}
        {hidden && <TranslationToggle visible={visible} onChange={show} />}
      </View>
      <AudioButton text={word.kana} />
    </View>
  )
}
