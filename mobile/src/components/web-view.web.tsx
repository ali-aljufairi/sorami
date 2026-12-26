import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react"

export type WebViewHandle = { injectJavaScript: (script: string) => void }

type Props = {
  ref?: Ref<WebViewHandle>
  source: { html: string }
  onMessage: (event: { nativeEvent: { data: string } }) => void
  accessibilityLabel?: string
}

type Frame = Window & {
  eval: (script: string) => unknown
  ReactNativeWebView?: { postMessage: (data: string) => void }
}

const connect =
  "<script>window.ReactNativeWebView={postMessage:function(data){parent.postMessage({soramiFrame:data},location.ancestorOrigins?location.ancestorOrigins[0]:'*')}}</script>"

export function WebView({ ref, source, onMessage, accessibilityLabel }: Props) {
  const frame = useRef<HTMLIFrameElement>(null)
  const receive = useRef(onMessage)
  useEffect(() => {
    receive.current = onMessage
  })
  useEffect(() => {
    function listen(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return
      const data: unknown = event.data?.soramiFrame
      if (typeof data === "string") receive.current({ nativeEvent: { data } })
    }
    window.addEventListener("message", listen)
    return () => window.removeEventListener("message", listen)
  }, [])
  useImperativeHandle(
    ref,
    () => ({
      injectJavaScript: (script) => void (frame.current?.contentWindow as Frame | null)?.eval(script),
    }),
    [],
  )
  const page = useMemo(() => source.html.replace("<head>", "<head>" + connect), [source.html])
  return (
    <iframe
      ref={frame}
      title={accessibilityLabel ?? "Sorami"}
      srcDoc={page}
      allow="microphone; autoplay; fullscreen; encrypted-media"
      style={{ width: "100%", height: "100%", border: 0, flex: 1 }}
    />
  )
}
