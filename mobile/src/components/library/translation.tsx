import { useState } from "react"
import { useAuth } from "@clerk/expo"
import { Pressable } from "react-native"
import { Text } from "@/components/ui"
import { useUserSettings } from "@/hooks/use-settings"

export function useHideEnglish() {
  const { isSignedIn } = useAuth()
  const settings = useUserSettings()
  return !!isSignedIn && (settings.data?.hide_english ?? settings.isPending)
}

export function useTranslations() {
  const hidden = useHideEnglish()
  const [choice, show] = useState<boolean>()
  return { hidden, visible: choice ?? !hidden, show }
}

export function TranslationToggle({
  visible,
  onChange,
}: {
  visible: boolean
  onChange: (visible: boolean) => void
}) {
  return (
    <TextButton
      title={visible ? "Hide English" : "Show English"}
      expanded={visible}
      onPress={() => onChange(!visible)}
    />
  )
}

export function TextButton({
  title,
  onPress,
  expanded,
  destructive,
  disabled,
  label,
}: {
  title: string
  onPress: () => void
  expanded?: boolean
  destructive?: boolean
  disabled?: boolean
  label?: string
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ expanded, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: "center",
        alignSelf: "flex-start",
        opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
      })}
    >
      <Text weight="semibold" tone={destructive ? "destructive" : "primary"}>
        {title}
      </Text>
    </Pressable>
  )
}
