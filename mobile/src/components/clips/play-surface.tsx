import type { ReactNode } from "react"
import { ActivityIndicator, Modal, Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Maximize, Minimize, Pause, Play, RotateCcw } from "lucide-react-native"
import { IconButton } from "@/components/ui"
import { radius } from "@/lib/theme"

export type PlayState = "loading" | "paused" | "playing" | "ended"

export const pictureStyle = { width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000000" } as const

export function PictureButton({
  state,
  label,
  onPress,
  bare,
}: {
  state: PlayState
  label: string
  onPress: () => void
  bare?: boolean
}) {
  const Icon = state === "ended" ? RotateCcw : state === "playing" ? Pause : Play
  const action = state === "playing" ? "Pause clip" : state === "ended" ? "Replay clip" : "Play clip"
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action}
      accessibilityHint={label}
      accessibilityState={{ busy: state === "loading" }}
      onPress={onPress}
      style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}
    >
      {bare || state === "playing" ? null : state === "loading" ? (
        <ActivityIndicator size="large" color="#ffffff" />
      ) : (
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: radius,
            backgroundColor: "#000000a6",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={30} color="#ffffff" fill={state === "ended" ? "none" : "#ffffff"} />
        </View>
      )}
    </Pressable>
  )
}

export function FullscreenButton({
  expanded,
  onPress,
  color = "#ffffff",
}: {
  expanded?: boolean
  onPress: () => void
  color?: string
}) {
  return (
    <IconButton
      icon={expanded ? Minimize : Maximize}
      label={expanded ? "Exit full screen" : "Full screen"}
      size={22}
      color={color}
      onPress={onPress}
    />
  )
}

export function FullscreenModal({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal
      visible={open}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
    >
      <View style={{ flex: 1, backgroundColor: "#000000" }}>
        {children}
        <View
          style={{
            position: "absolute",
            right: Math.max(insets.right, 8),
            bottom: insets.bottom + 12,
          }}
        >
          <FullscreenButton expanded onPress={onClose} />
        </View>
      </View>
    </Modal>
  )
}
