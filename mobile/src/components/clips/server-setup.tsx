import { Share, View } from "react-native"
import { Share2 } from "lucide-react-native"
import { Button, Heading, IconButton, Text, toast } from "@/components/ui"
import { pluginRepository } from "@/lib/clips/servers"
import { siteUrl } from "@/lib/config"
import { radius, useTheme } from "@/lib/theme"
import type { NewMediaLink } from "@/types/api"

function ShareField({ label, value }: { label: string; value: string }) {
  const theme = useTheme()
  return (
    <View style={{ gap: 4 }}>
      <Text size="sm" weight="semibold">
        {label}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Text
          selectable
          style={{
            flex: 1,
            padding: 12,
            borderRadius: radius,
            backgroundColor: theme.muted,
          }}
        >
          {value}
        </Text>
        <IconButton
          icon={Share2}
          label={"Share " + label.toLowerCase()}
          onPress={() => {
            Share.share({ message: value }).catch(() =>
              toast("Couldn’t open sharing. Press and hold the text to copy it.", { error: true }),
            )
          }}
        />
      </View>
    </View>
  )
}

function Step({ number, text }: { number: number; text: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Text weight="bold" tone="primary">
        {number}
      </Text>
      <Text style={{ flex: 1 }}>{text}</Text>
    </View>
  )
}

export function ServerSetup({ made, onDone }: { made: NewMediaLink; onDone: () => void }) {
  return (
    <View style={{ gap: 18 }}>
      <Heading size="xl">{made.link.name} is ready to connect</Heading>
      <Text>
        Copy or share the token now. Sorami shows it only once. If you lose it, remove this server and link it
        again.
      </Text>
      <ShareField label="Link token" value={made.token} />
      <Step
        number={1}
        text="In Jellyfin, open Dashboard, then Plugins, then Repositories, and add this repository."
      />
      <ShareField label="Plugin repository" value={pluginRepository} />
      <Step number={2} text="Install Sorami from the plugin catalog and restart Jellyfin." />
      <Step
        number={3}
        text="Open the Sorami plugin settings. Paste this Sorami address and the link token. Use your Jellyfin HTTPS address without /web for playback. Select only the libraries you want to share with this account."
      />
      <ShareField label="Sorami address" value={siteUrl} />
      <Step
        number={4}
        text="Run Sync Sorami clips under Scheduled Tasks, or wait half an hour. Then choose your shows here."
      />
      <Step number={5} text="For episodes without Japanese subtitles, turn on cloud transcription here." />
      <Button title="Done" onPress={onDone} />
    </View>
  )
}
