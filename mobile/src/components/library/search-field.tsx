import { useEffect, useRef, useState, type ComponentRef } from "react"
import { TextInput, View } from "react-native"
import { Search, X } from "lucide-react-native"
import { IconButton } from "@/components/ui"
import { fonts, radius, useTheme } from "@/lib/theme"

export function SearchField({
  label,
  value,
  onChange,
  onSubmit,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onSubmit?: (value: string) => void
}) {
  const theme = useTheme()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const sent = useRef(value)
  const [draft, setDraft] = useState(value)
  const [revision, setRevision] = useState(0)
  const [focused, setFocused] = useState(false)
  const change = useRef(onChange)
  useEffect(() => {
    change.current = onChange
  })
  useEffect(() => {
    if (draft === sent.current) return
    const timer = setTimeout(() => {
      sent.current = draft
      change.current(draft)
    }, 240)
    return () => clearTimeout(timer)
  }, [draft])
  useEffect(() => {
    if (value === sent.current) return
    sent.current = value
    setDraft(value)
    setRevision((previous) => previous + 1)
  }, [value])

  function send(text: string) {
    sent.current = text
    setDraft(text)
    onChange(text)
  }

  return (
    <View
      style={{
        flex: 1,
        minHeight: 50,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingLeft: focused ? 11 : 12,
        borderWidth: focused ? 2 : 1,
        borderColor: focused ? theme.primary : theme.input,
        borderRadius: radius,
        backgroundColor: theme.card,
      }}
    >
      <Search size={19} color={theme.mutedForeground} style={{ flexShrink: 0 }} />
      <TextInput
        key={revision}
        ref={input}
        defaultValue={value}
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={theme.mutedForeground}
        selectionColor={theme.primary}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChangeText={setDraft}
        onSubmitEditing={({ nativeEvent }) => {
          send(nativeEvent.text)
          onSubmit?.(nativeEvent.text)
        }}
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 48,
          padding: 0,
          color: theme.foreground,
          fontFamily: fonts.regular,
          fontSize: 16,
        }}
      />
      {draft !== "" && (
        <IconButton
          icon={X}
          size={18}
          label="Clear search"
          color={theme.mutedForeground}
          onPress={() => {
            input.current?.clear()
            send("")
            input.current?.focus()
          }}
        />
      )}
    </View>
  )
}
