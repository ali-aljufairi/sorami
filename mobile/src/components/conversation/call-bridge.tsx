import type { RefObject } from "react"
import { View } from "react-native"
import { WebView, type WebViewHandle } from "@/components/web-view"
import { siteUrl } from "@/lib/config"
import { callPage } from "@/lib/conversation/page"

const source = { html: callPage, baseUrl: siteUrl }

export function CallBridge({
  bridge,
}: {
  bridge: {
    ref: RefObject<WebViewHandle | null>
    version: number
    receive: (data: string) => void
    reload: () => void
  }
}) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", width: 1, height: 1, bottom: 0, right: 0, opacity: 0.01 }}
    >
      <WebView
        key={bridge.version}
        ref={bridge.ref}
        source={source}
        originWhitelist={["*"]}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grantIfSameHostElseDeny"
        setSupportMultipleWindows={false}
        geolocationEnabled={false}
        onShouldStartLoadWithRequest={(request) =>
          request.url === "about:blank" || request.url.replace(/\/+$/, "") === siteUrl
        }
        onMessage={(event) => bridge.receive(event.nativeEvent.data)}
        onContentProcessDidTerminate={bridge.reload}
        onRenderProcessGone={bridge.reload}
      />
    </View>
  )
}
