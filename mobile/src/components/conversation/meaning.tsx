import { useState } from "react"
import { Button, Text } from "@/components/ui"
import { useUserSettings } from "@/hooks/use-settings"

export function Meaning({ children }: { children: string }) {
  const hidden = useUserSettings().data?.hide_english
  const [visible, setVisible] = useState(false)
  if (!hidden) return <Text>{children}</Text>
  return (
    <>
      {visible && <Text>{children}</Text>}
      <Button
        title={visible ? "Hide English" : "Show English"}
        variant="ghost"
        style={{ alignSelf: "flex-start" }}
        onPress={() => setVisible(!visible)}
      />
    </>
  )
}
