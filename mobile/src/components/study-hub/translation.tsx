import { useState } from "react"
import { Pressable, View } from "react-native"
import { useHideEnglish } from "@/components/library/translation"
import { Text, type AppTextProps } from "@/components/ui"

type Props = Omit<AppTextProps, "children"> & { text?: string | null }

export function Translation({ text, ...props }: Props) {
  const hidden = useHideEnglish()
  if (!text) return null
  return hidden ? <Reveal key={text} text={text} {...props} /> : <Text {...props}>{text}</Text>
}

function Reveal({ text, ...props }: Omit<AppTextProps, "children"> & { text: string }) {
  const [visible, setVisible] = useState(false)
  const label = visible ? "Hide English" : "Show English"
  return (
    <View style={{ alignItems: props.center ? "center" : "flex-start" }}>
      {visible && <Text {...props}>{text}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: visible }}
        onPress={() => setVisible(!visible)}
        style={{ minHeight: 48, justifyContent: "center" }}
      >
        <Text {...props} size="sm" weight="medium" style={[props.style, { textDecorationLine: "underline" }]}>
          {label}
        </Text>
      </Pressable>
    </View>
  )
}
