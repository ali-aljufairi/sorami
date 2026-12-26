import { useState } from "react"
import { View } from "react-native"
import { Button, Failed, Field, Loading, toast } from "@/components/ui"
import { useProfile, useUpdateDisplayName } from "@/hooks/use-settings"

export function DisplayName({ fallback }: { fallback: string }) {
  const profile = useProfile()
  const save = useUpdateDisplayName()
  const [draft, setDraft] = useState<string | null>(null)
  if (!profile.data) {
    return profile.isError ? (
      <Failed message="Couldn’t load your display name." onRetry={() => void profile.refetch()} />
    ) : (
      <Loading label="Loading your profile…" />
    )
  }
  const saved = profile.data.user.display_name ?? ""
  const value = draft ?? (saved || fallback)
  const length = Array.from(value.trim()).length
  const valid = length > 0 && length <= 100
  const changed = draft !== null && value.trim() !== saved
  let error: string | undefined
  if (changed && !valid) error = "Enter a name between 1 and 100 characters."
  else if (save.isError) error = "Couldn’t save your name. Please try again."

  function submit() {
    if (!changed || !valid || save.isPending) return
    save.mutate(value, {
      onSuccess: () => {
        setDraft(null)
        toast("Name saved.")
      },
    })
  }

  return (
    <View style={{ gap: 12 }}>
      <Field
        label="Display name"
        error={error}
        value={value}
        placeholder="Your name"
        autoComplete="nickname"
        returnKeyType="done"
        editable={!save.isPending}
        onSubmitEditing={submit}
        onChangeText={(text) => {
          setDraft(text)
          save.reset()
        }}
      />
      {changed && <Button title="Save name" disabled={!valid} loading={save.isPending} onPress={submit} />}
    </View>
  )
}
