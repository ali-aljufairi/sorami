import { useState } from "react"
import { View } from "react-native"
import { Button, Sheet, SwitchRow, Text } from "@/components/ui"

export function RestartSheet({
  open,
  onResolve,
}: {
  open: boolean
  onResolve: (startOver: boolean, skipWarning: boolean) => void
}) {
  const [skip, setSkip] = useState(false)
  const resolve = (startOver: boolean, remember = skip) => {
    setSkip(false)
    onResolve(startOver, remember)
  }
  return (
    <Sheet
      open={open}
      onClose={() => resolve(false, false)}
      title="Start a new set?"
      footer={
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title="Keep this set" onPress={() => resolve(false)} style={{ flex: 1 }} />
          <Button title="Start over" variant="outline" onPress={() => resolve(true)} style={{ flex: 1 }} />
        </View>
      }
    >
      <Text>Starting a new set discards your answers in this set.</Text>
      <SwitchRow title="Don’t show again" value={skip} onChange={setSkip} />
    </Sheet>
  )
}
