import { useState, type ReactNode } from "react"
import { Pressable, View } from "react-native"
import { ChevronDown, ChevronUp } from "lucide-react-native"
import { useTheme } from "@/lib/theme"
import { Text, type Option } from "@/components/ui"

export function Toggles<T extends string | number>({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string
  options: readonly Option<T>[]
  selected: (value: T) => boolean
  onToggle: (value: T) => void
}) {
  const theme = useTheme()
  return (
    <View>
      <Text size="sm" weight="semibold">
        {label}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16 }}>
        {options.map(({ value, label: name }) => {
          const on = selected(value)
          return (
            <Pressable
              key={String(value)}
              accessibilityRole="togglebutton"
              accessibilityLabel={name}
              accessibilityState={{ checked: on }}
              onPress={() => onToggle(value)}
              style={{
                minHeight: 48,
                minWidth: 48,
                alignItems: "center",
                justifyContent: "center",
                borderBottomWidth: 2,
                borderColor: on ? theme.primary : "transparent",
              }}
            >
              <Text weight="semibold" tone={on ? "primary" : "mutedForeground"}>
                {name}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <View style={{ borderBottomWidth: 1, borderColor: theme.border }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <Text weight="semibold" style={{ flex: 1 }}>
          {title}
        </Text>
        <Chevron size={20} color={theme.mutedForeground} />
      </Pressable>
      {open && <View style={{ gap: 18, paddingBottom: 16 }}>{children}</View>}
    </View>
  )
}
