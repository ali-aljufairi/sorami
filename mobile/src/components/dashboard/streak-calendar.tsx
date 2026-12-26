import { View } from "react-native"
import { Check } from "lucide-react-native"
import { Text } from "@/components/ui"
import { calendarDays } from "@/lib/dashboard-data"
import { radius, useTheme } from "@/lib/theme"

const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" })
const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" })

export function StreakCalendar({ dates, today }: { dates: string[]; today: string }) {
  const theme = useTheme()
  const days = calendarDays(dates, today)
  return (
    <View style={{ paddingTop: 14, gap: 8 }}>
      <View
        style={{ flexDirection: "row" }}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {days.slice(0, 7).map(({ day, key }) => (
          <Text
            key={key}
            size="xs"
            tone="mutedForeground"
            center
            style={{ flex: 1 }}
            maxFontSizeMultiplier={1.2}
          >
            {weekday.format(day)}
          </Text>
        ))}
      </View>
      {[0, 7, 14, 21].map((start) => (
        <View key={start} style={{ flexDirection: "row", gap: 4 }}>
          {days.slice(start, start + 7).map(({ day, key, studied }) => (
            <View
              key={key}
              accessible
              accessibilityLabel={`${key === today ? "Today, " : ""}${dateLabel.format(day)}, ${studied ? "studied" : "no activity"}`}
              style={{
                flex: 1,
                minHeight: 46,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: radius,
                borderWidth: 1,
                borderColor: key === today ? theme.primary : "transparent",
                backgroundColor: studied ? theme.secondary : "transparent",
              }}
            >
              <Text size="sm" maxFontSizeMultiplier={1.2}>
                {day.getUTCDate()}
              </Text>
              {studied && <Check size={13} strokeWidth={3} color={theme.primary} />}
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}
