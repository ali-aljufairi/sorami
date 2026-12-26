import type { ReactNode } from "react"
import { View } from "react-native"
import { Button, Heading, Sheet } from "@/components/ui"
import { clearFilters, countFilters, type VocabularyFilters } from "@/lib/library/filters"
import type { LibraryGroup } from "@/types/api"
import { PART_OF_SPEECH_LABELS, PARTS_OF_SPEECH } from "@/types/pos-enum"
import { CheckRow } from "./check-row"

function toggle<T>(values: T[], item: T) {
  return values.includes(item) ? values.filter((value) => value !== item) : [...values, item]
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 18 }}>
      <Heading size="base" style={{ marginBottom: 4 }}>
        {title}
      </Heading>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{children}</View>
    </View>
  )
}

export function FilterSheet({
  open,
  onClose,
  filters,
  onChange,
  groups,
  result,
}: {
  open: boolean
  onClose: () => void
  filters: VocabularyFilters
  onChange: (filters: VocabularyFilters) => void
  groups: LibraryGroup[]
  result?: string
}) {
  const set = (changes: Partial<VocabularyFilters>) => onChange({ ...filters, ...changes })
  const progress = (value: 0 | 1) => () => set({ correct: filters.correct === value ? undefined : value })
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      footer={
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Clear"
            variant="outline"
            disabled={!countFilters(filters)}
            onPress={() => onChange({ ...clearFilters(filters), type: filters.type, jlpt: filters.jlpt })}
          />
          <Button title={result ? "Show " + result : "Done"} style={{ flex: 1 }} onPress={onClose} />
        </View>
      }
    >
      {groups.length > 0 && (
        <Section title={groups.length > 1 ? "In all of these groups" : "Groups"}>
          {groups.map((group) => (
            <CheckRow
              key={group.id}
              title={group.name}
              checked={filters.groups.includes(group.id)}
              onPress={() => set({ groups: toggle(filters.groups, group.id).sort((a, b) => a - b) })}
            />
          ))}
        </Section>
      )}
      {filters.type !== "kanji" && (
        <>
          <Section title="Words">
            <CheckRow
              title="Contains kanji"
              checked={filters.hasKanji}
              onPress={() => set({ hasKanji: !filters.hasKanji })}
            />
            <CheckRow title="No correct answers yet" checked={filters.correct === 0} onPress={progress(0)} />
            <CheckRow title="Answered correctly" checked={filters.correct === 1} onPress={progress(1)} />
          </Section>
          <Section title="Part of speech">
            {PARTS_OF_SPEECH.map((part) => (
              <CheckRow
                key={part}
                half
                title={PART_OF_SPEECH_LABELS[part]}
                checked={filters.parts.includes(part)}
                onPress={() => set({ parts: toggle(filters.parts, part).sort() })}
              />
            ))}
          </Section>
        </>
      )}
      {filters.type !== "words" && (
        <Section title="Kanji">
          <CheckRow
            title="On’yomi"
            checked={filters.onyomi}
            onPress={() => set({ onyomi: !filters.onyomi })}
          />
          <CheckRow
            title="Kun’yomi"
            checked={filters.kunyomi}
            onPress={() => set({ kunyomi: !filters.kunyomi })}
          />
          <CheckRow
            title="Most frequent first"
            checked={filters.frequency}
            onPress={() => set({ frequency: !filters.frequency })}
          />
        </Section>
      )}
    </Sheet>
  )
}
