import { useEffect, useState, type ReactNode } from "react"
import { Keyboard, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useNavigation, useRouter } from "expo-router"
import { ArrowLeft } from "lucide-react-native"
import { gutter, useTheme } from "@/lib/theme"
import { IconButton } from "./button"
import { Heading } from "./text"

export function Header({
  title,
  back = true,
  right,
  onBack,
}: {
  title: string
  back?: boolean
  right?: ReactNode
  onBack?: () => void
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const navigation = useNavigation()
  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: theme.background,
        borderBottomWidth: 1,
        borderColor: theme.border,
      }}
    >
      <View
        style={{
          minHeight: 58,
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: back ? 6 : gutter,
          paddingRight: 8,
          gap: 4,
        }}
      >
        {back && (
          <IconButton
            icon={ArrowLeft}
            label="Back"
            onPress={
              onBack ?? (() => (navigation.canGoBack() ? router.back() : router.replace("/dashboard")))
            }
          />
        )}
        <Heading size={back ? "lg" : "xl"} numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Heading>
        {right}
      </View>
    </View>
  )
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ios = Platform.OS === "ios"
    const shown = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setOpen(true))
    const hidden = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setOpen(false))
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [])
  return open
}

export function Screen({
  title,
  back,
  onBack,
  right,
  children,
  footer,
  scroll = true,
  padded = true,
  onRefresh,
  refreshing = false,
}: {
  title?: string
  back?: boolean
  onBack?: () => void
  right?: ReactNode
  children: ReactNode
  footer?: ReactNode
  scroll?: boolean
  padded?: boolean
  onRefresh?: () => void
  refreshing?: boolean
}) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const keyboardOpen = useKeyboardOpen()
  const content = { width: "100%" as const, maxWidth: 760, alignSelf: "center" as const }
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: theme.background }}
    >
      {title !== undefined && <Header title={title} back={back} onBack={onBack} right={right} />}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={theme.primary}
                colors={[theme.blue]}
              />
            ) : undefined
          }
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: padded ? gutter : 0,
            paddingTop: title === undefined ? insets.top + 16 : 20,
            paddingBottom: 32 + (footer ? 0 : insets.bottom),
          }}
        >
          <View style={[content, { flexGrow: 1 }]}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[content, { flex: 1, paddingHorizontal: padded ? gutter : 0 }]}>{children}</View>
      )}
      {footer && (
        <View
          style={{
            borderTopWidth: 1,
            borderColor: theme.border,
            backgroundColor: theme.background,
            paddingHorizontal: gutter,
            paddingTop: 12,
            paddingBottom: 12 + (keyboardOpen ? 0 : insets.bottom),
          }}
        >
          <View style={content}>{footer}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  )
}
