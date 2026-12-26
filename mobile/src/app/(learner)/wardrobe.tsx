import { useState } from "react"
import { Pressable, View } from "react-native"
import { ChevronDown, ChevronUp, LockKeyhole } from "lucide-react-native"
import { DressedMochi } from "@/components/mochi"
import { Button, Failed, Loading, Screen, Text, UnderlineTabs } from "@/components/ui"
import { useMochi, useSaveOutfit } from "@/hooks/use-mochi"
import { gutter, useTheme } from "@/lib/theme"
import { outfitNames as names, type Outfit, type Rewards } from "@/lib/wardrobe"

const slots = [
  { value: "headwear", label: "Headwear" },
  { value: "neckwear", label: "Neckwear" },
] as const

export default function WardrobeScreen() {
  const query = useMochi()
  if (query.data) return <Wardrobe data={query.data} />
  return (
    <Screen title="Customize Mochi">
      {query.isError || query.isPaused ? (
        <Failed message="Couldn’t load your wardrobe." onRetry={() => void query.refetch()} />
      ) : (
        <Loading label="Loading your wardrobe…" />
      )}
    </Screen>
  )
}

function Wardrobe({ data }: { data: Rewards }) {
  const save = useSaveOutfit()
  const [draft, setDraft] = useState<Outfit>()
  const [slot, setSlot] = useState<keyof Outfit>("headwear")
  const { points } = data
  const sorted = [...data.items].sort((a, b) => a.points - b.points)
  const next = sorted.find((item) => item.points > points)
  const outfit: Outfit = draft ?? data
  const locked = sorted.filter((item) => item.id === outfit[item.slot] && item.points > points)
  const changed = slots.some(({ value }) => data[value] !== outfit[value])
  const status = locked.length
    ? locked.map((item) => names[item.id] + " unlocks at " + item.points + " points.").join(" ")
    : save.isError
      ? "Couldn’t save your outfit. Try again."
      : save.isSuccess && !changed
        ? "Outfit saved."
        : ""

  return (
    <Screen
      title="Customize Mochi"
      footer={
        <View style={{ gap: 8 }}>
          {!!status && (
            <Text
              size="sm"
              center
              tone={save.isError && !locked.length ? "destructive" : "foreground"}
              accessibilityLiveRegion="polite"
            >
              {status}
            </Text>
          )}
          <Button
            title={save.isPending ? "Saving…" : "Save outfit"}
            loading={save.isPending}
            disabled={!!locked.length || !changed}
            onPress={() => save.mutate(outfit, { onSuccess: () => setDraft(undefined) })}
          />
        </View>
      }
    >
      <Stage outfit={outfit} points={points} next={next} saved={save.isSuccess} />
      <View style={{ marginTop: 8, marginBottom: 14 }}>
        <UnderlineTabs label="Accessories" options={slots} value={slot} onChange={setSlot} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }}>
        {[{ id: "none" as const, points: 0 }, ...sorted.filter((item) => item.slot === slot)].map((item) => (
          <Item
            key={slot + item.id}
            id={item.id}
            slot={slot}
            cost={item.points}
            locked={item.points > points}
            selected={outfit[slot] === item.id}
            disabled={save.isPending}
            onPress={() => {
              save.reset()
              setDraft({ headwear: outfit.headwear, neckwear: outfit.neckwear, [slot]: item.id })
            }}
          />
        ))}
      </View>
      <Earning />
    </Screen>
  )
}

function Stage({
  outfit,
  points,
  next,
  saved,
}: {
  outfit: Outfit
  points: number
  next?: Rewards["items"][number]
  saved: boolean
}) {
  const theme = useTheme()
  const ink = { color: theme.ink }
  const wearing = [names[outfit.headwear], names[outfit.neckwear]]
    .filter((name) => name !== "None")
    .join(" and ")
  return (
    <View
      style={{
        marginHorizontal: -gutter,
        marginTop: -20,
        paddingHorizontal: gutter,
        paddingVertical: 18,
        backgroundColor: theme.ice,
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
      }}
    >
      <DressedMochi
        pose={saved ? "cheer" : "hello"}
        width={164}
        headwear={outfit.headwear}
        neckwear={outfit.neckwear}
        alt={wearing ? "Mochi wearing " + wearing : "Mochi"}
      />
      <View style={{ flex: 1, gap: 8 }}>
        <Text size="lg" weight="bold" style={ink}>
          {points.toLocaleString("en")} {points === 1 ? "point" : "points"}
        </Text>
        {next && (
          <Text size="sm" style={ink}>
            {next.points - points} more for {names[next.id]}
          </Text>
        )}
      </View>
    </View>
  )
}

function Item({
  id,
  slot,
  cost,
  locked,
  selected,
  disabled,
  onPress,
}: {
  id: Outfit[keyof Outfit]
  slot: keyof Outfit
  cost: number
  locked: boolean
  selected: boolean
  disabled: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={names[id] + ", " + (locked ? "locked, " + cost + " points" : "unlocked")}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.sky + "33" }}
      style={{
        width: "50%",
        paddingVertical: 8,
        alignItems: "center",
        gap: 3,
        borderBottomWidth: 2,
        borderColor: selected ? theme.primary : "transparent",
      }}
    >
      <DressedMochi width={112} headwear="none" neckwear="none" {...{ [slot]: id }} />
      <Text weight="semibold" tone={selected ? "primary" : "foreground"}>
        {names[id]}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 20 }}>
        {locked && (
          <>
            <LockKeyhole size={14} color={theme.mutedForeground} />
            <Text size="sm" tone="mutedForeground">
              {cost} points
            </Text>
          </>
        )}
      </View>
    </Pressable>
  )
}

function Earning() {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const Icon = open ? ChevronUp : ChevronDown
  return (
    <View style={{ marginTop: 18 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ minHeight: 50, flexDirection: "row", alignItems: "center", gap: 8 }}
      >
        <Text weight="semibold" style={{ flex: 1 }}>
          How to earn points
        </Text>
        <Icon size={20} color={theme.mutedForeground} />
      </Pressable>
      {open && (
        <Text tone="mutedForeground" style={{ paddingBottom: 14 }}>
          Finish a vocabulary, kanji, reading or grammar set. Each answer earns 1 point, plus 1 for getting it
          right. Each word you find in a saved Word Builder game earns 2.
        </Text>
      )}
    </View>
  )
}
