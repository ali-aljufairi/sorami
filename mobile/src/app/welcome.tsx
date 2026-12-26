import { View } from "react-native"
import { useRouter } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Logo, Mochi } from "@/components/mochi"
import { Button, Heading, Text } from "@/components/ui"
import { AudioButton } from "@/components/audio-button"
import { gutter, useTheme } from "@/lib/theme"

export default function Welcome() {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const light = { color: "#ffffff" }
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.deepBlue,
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 20,
        paddingHorizontal: gutter,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Logo size={44} />
        <Text weight="bold" size="xl" style={light}>
          Sorami
        </Text>
      </View>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 10 }}>
        <Mochi pose="hello" width={250} alt="Mochi, the cloud kitten, waving" />
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text ja weight="bold" size={40} style={light}>
            こんにちは
          </Text>
          <AudioButton text="こんにちは" color="#ffffff" />
        </View>
        <Heading center size="title" style={light}>
          Learn Japanese
        </Heading>
      </View>
      <View style={{ gap: 10, width: "100%", maxWidth: 480, alignSelf: "center" }}>
        <Button title="Start your first lesson" variant="sun" onPress={() => router.push("/learn")} />
        <Button
          title="Sign in or create an account"
          variant="outline"
          color="#ffffff"
          style={{ borderColor: "#ffffff" }}
          onPress={() => router.push("/sign-in")}
        />
      </View>
    </View>
  )
}
