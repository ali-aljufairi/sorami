import { Pressable, View } from "react-native"
import { studyActivities } from "@/lib/shortcuts/activities"
import { useTheme } from "@/lib/theme"
import { Text } from "@/components/ui"

type Props = { pinned: string[]; recent: string[]; onOpen: (type: string) => void }

export function Shortcuts({ pinned, recent, onOpen }: Props) {
  const theme = useTheme()
  const groups = [
    { label: "Pinned", types: pinned },
    { label: "Recent", types: recent },
  ].filter(({ types }) => types.length > 0)
  if (!groups.length) return null
  return (
    <View style={{ marginTop: 10 }}>
      {groups.map(({ label, types }) => (
        <View key={label} style={{ borderBottomWidth: 1, borderColor: theme.border, paddingTop: 8 }}>
          <Text size={13} weight="semibold" tone="mutedForeground" accessibilityRole="header">
            {label}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 20 }}>
            {types.map((type) => {
              const activity = studyActivities.find((option) => option.type === type)
              if (!activity) return null
              return (
                <Pressable
                  key={type}
                  accessibilityRole="button"
                  accessibilityLabel={activity.title}
                  onPress={() => onOpen(type)}
                  style={({ pressed }) => ({
                    minHeight: 48,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 7,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <activity.icon size={18} color={theme.primary} strokeWidth={1.8} />
                  <Text size={15} weight="medium">
                    {activity.title}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </View>
      ))}
    </View>
  )
}
