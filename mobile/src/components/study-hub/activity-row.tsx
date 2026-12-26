import { ArrowDown, ArrowUp, Star } from "lucide-react-native"
import { Pressable, View } from "react-native"
import type { StudyActivity } from "@/lib/shortcuts/activities"
import { useTheme } from "@/lib/theme"
import { IconButton, Text } from "@/components/ui"

type Props = {
  activity: StudyActivity
  pinned: boolean
  full: boolean
  editing: boolean
  first: boolean
  last: boolean
  onOpen: () => void
  onPin: () => void
  onMove: (step: -1 | 1) => void
}

export function ActivityRow({ activity, pinned, full, editing, first, last, onOpen, onPin, onMove }: Props) {
  const theme = useTheme()
  const { title, description, icon: Icon } = activity
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: theme.border }}
    >
      <Pressable
        accessibilityRole={editing ? undefined : "button"}
        accessibilityLabel={title}
        accessibilityHint={editing ? undefined : description}
        disabled={editing}
        onPress={onOpen}
        android_ripple={{ color: theme.sky + "33" }}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: 60,
          paddingVertical: 11,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Icon size={23} color={theme.primary} strokeWidth={1.8} />
        <Text size={17} weight="semibold" style={{ flex: 1 }}>
          {title}
        </Text>
      </Pressable>
      {editing ? (
        <>
          <IconButton
            icon={ArrowUp}
            label={`Move ${title} earlier`}
            disabled={first}
            onPress={() => onMove(-1)}
          />
          <IconButton
            icon={ArrowDown}
            label={`Move ${title} later`}
            disabled={last}
            onPress={() => onMove(1)}
          />
        </>
      ) : (
        <IconButton
          icon={Star}
          label={`${pinned ? "Unpin" : "Pin"} ${title}`}
          selected={pinned}
          color={pinned ? theme.primary : theme.mutedForeground}
          disabled={full && !pinned}
          onPress={onPin}
        />
      )}
    </View>
  )
}
