import { useState, type RefObject } from "react"
import { TextInput, View, type TextInputInstance } from "react-native"
import { ArrowUp, Square } from "lucide-react-native"
import { IconButton } from "@/components/ui"
import { fonts, radius, useTheme } from "@/lib/theme"

export function Composer({
  field,
  label,
  placeholder,
  value,
  onChange,
  onSend,
  onStop,
  busy,
  disabled = false,
  maxLength,
}: {
  field: RefObject<TextInputInstance | null>
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onStop: () => void
  busy: boolean
  disabled?: boolean
  maxLength?: number
}) {
  const theme = useTheme()
  const [focused, setFocused] = useState(false)
  const ready = !!value.trim() && !disabled
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        gap: 6,
        padding: focused ? 3 : 4,
        borderWidth: focused ? 2 : 1,
        borderColor: focused ? theme.primary : theme.input,
        borderRadius: radius,
        backgroundColor: theme.card,
      }}
    >
      <TextInput
        ref={field}
        multiline
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={theme.mutedForeground}
        selectionColor={theme.primary}
        value={value}
        maxLength={maxLength}
        editable={!disabled}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          flex: 1,
          minHeight: 48,
          maxHeight: 132,
          paddingHorizontal: 10,
          paddingVertical: 12,
          color: theme.foreground,
          fontFamily: fonts.regular,
          fontSize: 16,
          textAlignVertical: "center",
        }}
      />
      {busy ? (
        <IconButton
          icon={Square}
          label="Stop response"
          size={18}
          color={theme.background}
          selected
          onPress={onStop}
          style={{ backgroundColor: theme.foreground, borderRadius: radius }}
        />
      ) : (
        <IconButton
          icon={ArrowUp}
          label="Send message"
          color={ready ? theme.primaryForeground : theme.mutedForeground}
          disabled={!ready}
          onPress={onSend}
          style={{ backgroundColor: ready ? theme.primary : theme.muted, borderRadius: radius }}
        />
      )}
    </View>
  )
}
