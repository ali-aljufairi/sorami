import { useState, type ComponentProps, type ReactNode } from "react"
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch as NativeSwitch,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Check, ChevronDown, ChevronRight, X, type LucideIcon } from "lucide-react-native"
import { fonts, gutter, radius, useTheme } from "@/lib/theme"
import { IconButton } from "./button"
import { Facts, Heading, Text } from "./text"

export function Field({
  label,
  error,
  hint,
  ja,
  style,
  ref,
  ...props
}: ComponentProps<typeof TextInput> & {
  label: string
  error?: string
  hint?: string
  ja?: boolean
}) {
  const theme = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      <Text size="sm" weight="semibold">
        {label}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={theme.mutedForeground}
        selectionColor={theme.primary}
        {...props}
        onFocus={(event) => {
          setFocused(true)
          props.onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          props.onBlur?.(event)
        }}
        style={[
          {
            minHeight: 50,
            borderWidth: focused ? 2 : 1,
            borderColor: error ? theme.destructive : focused ? theme.primary : theme.input,
            borderRadius: radius,
            paddingHorizontal: focused ? 13 : 14,
            paddingVertical: focused ? 9 : 10,
            color: theme.foreground,
            backgroundColor: theme.card,
            fontFamily: ja ? fonts.ja : fonts.regular,
            fontSize: 16,
          },
          style,
        ]}
      />
      {error && (
        <Text size="sm" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  )
}

type Detail = string | readonly (string | false | undefined)[]
export type Option<T> = { value: T; label: string; detail?: Detail }

export function UnderlineTabs<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  const theme = useTheme()
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, borderBottomWidth: 1, borderColor: theme.border }}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      contentContainerStyle={{ gap: 16 }}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={{
              minHeight: 48,
              minWidth: 40,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: 2,
              borderColor: selected ? theme.primary : "transparent",
            }}
          >
            <Text weight="semibold" tone={selected ? "primary" : "mutedForeground"}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ flex: 1, minHeight: 60, backgroundColor: "#0008" }}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: theme.background,
            maxHeight: "85%",
            paddingBottom: insets.bottom + 12,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingLeft: gutter,
              paddingRight: 6,
              paddingTop: 6,
            }}
          >
            <Heading size="lg" style={{ flex: 1 }}>
              {title}
            </Heading>
            <IconButton icon={X} label="Close" onPress={onClose} />
          </View>
          <ScrollView
            style={{ flexGrow: 0 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 12 }}
          >
            {children}
          </ScrollView>
          {footer && <View style={{ paddingHorizontal: gutter, paddingTop: 10 }}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
  compact,
}: {
  label: string
  value: T | undefined
  options: readonly Option<T>[]
  onChange: (value: T) => void
  disabled?: boolean
  compact?: boolean
}) {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)
  return (
    <View style={{ gap: 6 }}>
      {!compact && (
        <Text size="sm" weight="semibold">
          {label}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ", " + (selected?.label ?? "not set")}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={{
          minHeight: 48,
          borderWidth: 1,
          borderColor: theme.input,
          borderRadius: radius,
          paddingHorizontal: compact ? 10 : 14,
          flexDirection: "row",
          alignItems: "center",
          gap: compact ? 6 : 8,
          opacity: disabled ? 0.5 : 1,
          backgroundColor: theme.card,
        }}
      >
        <Text style={{ flex: compact ? undefined : 1 }} numberOfLines={1}>
          {selected?.label ?? "Choose"}
        </Text>
        <ChevronDown size={18} color={theme.mutedForeground} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        {options.map((option) => (
          <Row
            key={String(option.value)}
            title={option.label}
            detail={option.detail}
            selected={option.value === value}
            onPress={() => {
              onChange(option.value)
              setOpen(false)
            }}
          />
        ))}
      </Sheet>
    </View>
  )
}

export function Row({
  title,
  detail,
  icon: Icon,
  right,
  selected,
  onPress,
  ja,
  onLongPress,
}: {
  title: string
  detail?: Detail
  icon?: LucideIcon
  right?: ReactNode
  selected?: boolean
  onPress?: () => void
  onLongPress?: () => void
  ja?: boolean
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityState={selected === undefined ? undefined : { selected }}
      disabled={!onPress && !onLongPress}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: theme.sky + "33" }}
      style={({ pressed }) => ({
        minHeight: 60,
        paddingVertical: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        borderBottomWidth: 1,
        borderColor: theme.border,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      {Icon && <Icon size={22} color={theme.primary} strokeWidth={1.8} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="semibold" ja={ja}>
          {title}
        </Text>
        {detail && (
          <Facts size="sm" tone="mutedForeground" items={typeof detail === "string" ? [detail] : detail} />
        )}
      </View>
      {right ??
        (selected !== undefined ? (
          <Check size={20} color={selected ? theme.primary : "transparent"} />
        ) : onPress ? (
          <ChevronRight size={20} color={theme.mutedForeground} />
        ) : null)}
    </Pressable>
  )
}

export function SwitchRow({
  title,
  detail,
  value,
  onChange,
  disabled,
}: {
  title: string
  detail?: string
  value: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={detail}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{
        minHeight: 60,
        paddingVertical: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        borderBottomWidth: 1,
        borderColor: theme.border,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="semibold">{title}</Text>
        {detail && (
          <Text size="sm" tone="mutedForeground">
            {detail}
          </Text>
        )}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <NativeSwitch
          value={value}
          disabled={disabled}
          trackColor={{ true: theme.blue, false: theme.input }}
          thumbColor="#ffffff"
        />
      </View>
    </Pressable>
  )
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const theme = useTheme()
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }}
      style={{
        height: 6,
        backgroundColor: theme.secondary,
        borderRadius: radius,
        overflow: "hidden",
      }}
    >
      <View style={{ width: `${percent}%`, height: 6, backgroundColor: theme.primary }} />
    </View>
  )
}
