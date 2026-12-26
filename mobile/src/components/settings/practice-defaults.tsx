import { useState } from "react"
import { View } from "react-native"
import { SetupFields } from "@/components/practice/setup-fields"
import { useSetup } from "@/components/practice/use-setup"
import { Button, toast } from "@/components/ui"
import { initialPreferences, remember } from "@/lib/practice/preferences"
import type { Subject } from "@/lib/practice/session"

type Props = { subject: Subject; label: string; level: number; userId: string }

export function PracticeDefaults({ subject, label, level, userId }: Props) {
  const [draft, setDraft] = useState(() => initialPreferences(subject, false, level, userId))
  const context = { subject, review: false, courses: false, draft }
  const setup = useSetup(context)
  return (
    <View style={{ gap: 20 }}>
      <SetupFields
        {...context}
        setup={setup}
        update={(changes) => setDraft((previous) => ({ ...previous, ...changes }))}
      />
      <Button
        title="Save practice settings"
        disabled={setup.blocked}
        onPress={() => {
          remember(subject, draft, false, userId)
          toast(label + " settings saved.")
        }}
      />
    </View>
  )
}
