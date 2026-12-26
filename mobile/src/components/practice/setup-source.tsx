import { View } from "react-native"
import { Button, Select, Text, UnderlineTabs } from "@/components/ui"
import type { Preferences } from "@/lib/practice/preferences"
import type { SetupContext, SetupState } from "./use-setup"

export const levels = [5, 4, 3, 2, 1].map((value) => ({ value, label: "N" + value }))

export function SourceFields({
  review,
  courses,
  draft: p,
  setup,
  update,
}: SetupContext & { setup: SetupState; update: (changes: Partial<Preferences>) => void }) {
  const { words, allowGroup, courseList, unitList, groupList, available } = setup
  const stale = (loading: boolean, name: string, value: number | null) => ({
    value: value ?? 0,
    label: loading ? "Loading…" : "Select another " + name,
  })
  return (
    <>
      {!review && !courses && (
        <View>
          <Text size="sm" weight="semibold">
            JLPT level
          </Text>
          <UnderlineTabs
            label="JLPT level"
            options={levels}
            value={p.level}
            onChange={(level) => update({ level, otherLevels: [], course: null, unit: null })}
          />
        </View>
      )}
      {words && (
        <Select
          label="Course"
          value={p.course ?? 0}
          options={[
            { value: 0, label: courses ? "Choose a course" : "All vocabulary" },
            ...(setup.staleCourse ? [stale(courseList.isLoading, "course", p.course)] : []),
            ...available.map((course) => ({
              value: course.id,
              label: course.name,
              detail: courses ? "JLPT N" + course.level : undefined,
            })),
          ]}
          onChange={(id) => {
            const course = available.find((item) => item.id === id)
            update({
              course: course?.id ?? null,
              unit: null,
              group: null,
              level: course?.level ?? p.level,
              otherLevels: [],
            })
          }}
        />
      )}
      {words && p.course !== null && (
        <Select
          label="Unit"
          value={p.unit ?? 0}
          options={[
            { value: 0, label: "All units" },
            ...(setup.staleUnit ? [stale(unitList.isLoading, "unit", p.unit)] : []),
            ...(unitList.data ?? []).map((unit) => ({
              value: unit.id,
              label: unit.title || unit.name || unit.path,
            })),
          ]}
          onChange={(unit) => update({ unit: unit || null })}
        />
      )}
      {(courseList.isError || unitList.isError) && (
        <Button
          variant="ghost"
          title="Couldn’t load course data. Retry"
          onPress={() => void (courseList.isError ? courseList.refetch() : unitList.refetch())}
        />
      )}
      {courses && courseList.isSuccess && !available.length && <Text>No courses are available.</Text>}
      {allowGroup && (
        <Select
          label={words ? "Word group" : "Kanji group"}
          value={p.group ?? 0}
          options={[
            { value: 0, label: "All groups" },
            ...(setup.staleGroup ? [stale(groupList.isLoading, "group", p.group)] : []),
            ...(groupList.data ?? []).map((group) => ({ value: Number(group.id), label: group.name })),
          ]}
          onChange={(group) => update({ group: group || null })}
        />
      )}
      {allowGroup && groupList.isError && (
        <Button
          variant="ghost"
          title="Couldn’t load groups. Retry"
          onPress={() => void groupList.refetch()}
        />
      )}
    </>
  )
}
