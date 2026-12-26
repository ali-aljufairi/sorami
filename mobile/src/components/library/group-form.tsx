import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { Button, Field, Screen, Text } from "@/components/ui"
import { useSaveGroup } from "@/hooks/use-groups"
import { useMembership } from "@/hooks/use-library"
import type { EntryRef } from "@/lib/library/entries"
import type { LibraryGroup } from "@/types/api"

const bytes = (text: string) => new TextEncoder().encode(text.trim()).length

export function GroupForm({
  title,
  group,
  groups,
  entry,
}: {
  title: string
  group?: LibraryGroup
  groups: LibraryGroup[]
  entry?: { kind: EntryRef["kind"]; id: number }
}) {
  const router = useRouter()
  const save = useSaveGroup()
  const { change } = useMembership()
  const [name, setName] = useState(group?.name ?? "")
  const [description, setDescription] = useState(group?.description ?? "")
  const done = save.isPending || save.isSuccess
  const nameError = done
    ? undefined
    : groups.some((item) => item.id !== group?.id && item.name === name.trim())
      ? "A group with this name already exists."
      : bytes(name) > 100
        ? "Please shorten the group name."
        : undefined
  const descriptionError = bytes(description) > 500 ? "Please shorten the description." : undefined
  const disabled = !name.trim() || !!nameError || !!descriptionError || done

  function submit() {
    if (disabled) return
    save.mutate(
      { id: group?.id, name: name.trim(), description: description.trim() },
      {
        onSuccess: (saved) => {
          if (entry) change.mutate({ groupId: saved.id, entry: { kind: entry.kind, item: { id: entry.id } } })
          if ((group || entry) && router.canGoBack()) router.back()
          else router.replace({ pathname: "/groups", params: { group: String(saved.id) } })
        },
      },
    )
  }

  return (
    <Screen
      title={title}
      footer={
        <Button
          title={group ? "Save changes" : "Create group"}
          loading={save.isPending}
          disabled={disabled}
          onPress={submit}
        />
      }
    >
      <View style={{ gap: 18 }}>
        <Field
          label="Name"
          defaultValue={name}
          onChangeText={setName}
          placeholder="JLPT N5 verbs"
          autoFocus={!group}
          editable={!save.isPending}
          returnKeyType="next"
          error={nameError}
        />
        <Field
          label="Description (optional)"
          defaultValue={description}
          onChangeText={setDescription}
          editable={!save.isPending}
          multiline
          error={descriptionError}
          style={{ minHeight: 96, textAlignVertical: "top" }}
        />
        {save.isError && (
          <Text tone="destructive" accessibilityRole="alert">
            Couldn’t save this group. Check the name and try again.
          </Text>
        )}
      </View>
    </Screen>
  )
}
