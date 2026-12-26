import type { ReactNode } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import * as WebBrowser from "expo-web-browser"
import { ExternalLink, Plus } from "lucide-react-native"
import { SvgXml } from "react-native-svg"
import { AudioButton } from "@/components/audio-button"
import { Button, Facts, Failed, Heading, Loading, Message, Row, Text, toast } from "@/components/ui"
import { useGroups } from "@/hooks/use-groups"
import { useEntry, useMembership } from "@/hooks/use-library"
import { entryAudioText, entryMeaning, entryTerm, type Entry } from "@/lib/library/entries"
import { strokeDiagram } from "@/lib/library/strokes"
import { useTheme } from "@/lib/theme"
import { CheckRow } from "./check-row"
import { FavoriteButton } from "./entry-actions"
import { entryFacts, EntryTerm } from "./entry-row"
import { TranslationToggle, useTranslations } from "./translation"

export function EntryDetail({
  kind,
  id,
  term,
  groupId,
}: {
  kind: Entry["kind"]
  id: number
  term: string
  groupId?: number
}) {
  const query = useEntry(kind, id, term, groupId)
  if (query.data) return <Detail entry={query.data} />
  if (query.isPending) return <Loading />
  if (query.isError) return <Failed onRetry={() => void query.refetch()} />
  return <Message title="Entry not found" />
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme()
  return (
    <View style={{ borderTopWidth: 1, borderColor: theme.border, paddingVertical: 16, gap: 6 }}>
      <Heading size="base">{title}</Heading>
      {children}
    </View>
  )
}

function Reading({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <View accessible style={{ flexDirection: "row", gap: 14 }}>
      <Text tone="mutedForeground" style={{ width: 84 }}>
        {label}
      </Text>
      <Text ja={label !== "Romaji"} size="lg" style={{ flex: 1 }} selectable>
        {value}
      </Text>
    </View>
  )
}

function Detail({ entry }: { entry: Entry }) {
  const { hidden, visible, show } = useTranslations()
  const term = entryTerm(entry)
  const meaning = entryMeaning(entry)
  const kanji = entry.kind === "kanji" ? entry.item : undefined
  const word = entry.kind === "word" ? entry.item : undefined
  const hasReading = !!(word?.kana || word?.romaji || kanji?.onyomi || kanji?.kunyomi)
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", paddingBottom: 6 }}>
        <View style={{ flex: 1 }}>
          <EntryTerm entry={entry} size={kanji ? 72 : 44} />
        </View>
        <AudioButton text={entryAudioText(entry)} audioPath={entry.item.audio_path} size={28} />
        <FavoriteButton entry={entry} />
      </View>
      <View style={{ paddingBottom: 16 }}>
        <Facts tone="mutedForeground" items={entryFacts(entry)} />
      </View>
      {!!meaning && (
        <Section title="Meaning">
          {visible && (
            <Text size="lg" selectable>
              {meaning}
            </Text>
          )}
          {hidden && <TranslationToggle visible={visible} onChange={show} />}
        </Section>
      )}
      {hasReading && (
        <Section title="Reading">
          <Reading label="Kana" value={word?.kana} />
          <Reading label="Romaji" value={word?.romaji} />
          <Reading label="On’yomi" value={kanji?.onyomi} />
          <Reading label="Kun’yomi" value={kanji?.kunyomi} />
        </Section>
      )}
      {kanji && <Strokes character={term} svg={kanji.strokes_svg} count={kanji.stroke_count} />}
      <GroupMembership entry={entry} />
      <Button
        title="Look up on Jisho"
        icon={ExternalLink}
        variant="ghost"
        style={{ alignSelf: "flex-start" }}
        onPress={() =>
          WebBrowser.openBrowserAsync("https://jisho.org/search/" + encodeURIComponent(term)).catch(() =>
            toast("Couldn’t open Jisho. Try again.", { error: true }),
          )
        }
      />
    </View>
  )
}

function Strokes({
  character,
  svg,
  count,
}: {
  character: string
  svg?: string | null
  count?: number | null
}) {
  const theme = useTheme()
  const xml = strokeDiagram(svg, theme.foreground, theme.primary)
  if (!xml) return null
  return (
    <Section title={count ? count + (count === 1 ? " stroke" : " strokes") : "Stroke order"}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={"Stroke order for " + character}
        style={{ width: 220, height: 220 }}
      >
        <SvgXml xml={xml} width="100%" height="100%" viewBox="0 0 109 109" onError={() => {}} />
      </View>
    </Section>
  )
}

function GroupMembership({ entry }: { entry: Entry }) {
  const router = useRouter()
  const groups = useGroups()
  const { change } = useMembership()
  return (
    <Section title="Groups">
      {groups.isPending && <Text tone="mutedForeground">Loading groups…</Text>}
      {!groups.data && groups.isError && (
        <Button
          title="Couldn’t load your groups. Try again"
          variant="ghost"
          onPress={() => void groups.refetch()}
        />
      )}
      {groups.data?.map((group) => {
        const saved = !!entry.item.group_ids?.includes(group.id)
        return (
          <CheckRow
            key={group.id}
            title={group.name}
            checked={saved}
            disabled={change.isPending}
            onPress={() => change.mutate({ entry, groupId: group.id, remove: saved })}
          />
        )
      })}
      {groups.data && (
        <Row
          title="New group"
          icon={Plus}
          onPress={() =>
            router.push({
              pathname: "/groups/edit",
              params: { kind: entry.kind, item: String(entry.item.id) },
            })
          }
        />
      )}
    </Section>
  )
}
