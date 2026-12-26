import { useCallback, useMemo, useRef, type RefObject } from "react"
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native"

export function useFollow<T extends { scrollToEnd: (options?: { animated?: boolean }) => void }>() {
  const list = useRef<T>(null) as RefObject<T | null>
  const following = useRef(true)
  const offset = useRef(0)
  const settle = useCallback(() => {
    if (following.current) list.current?.scrollToEnd({ animated: false })
  }, [])
  const follow = useCallback(() => {
    following.current = true
    settle()
  }, [settle])
  const onScroll = useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent
    if (contentSize.height - contentOffset.y - layoutMeasurement.height < 64) following.current = true
    else if (contentOffset.y < offset.current - 1) following.current = false
    offset.current = contentOffset.y
  }, [])
  return useMemo(
    () => ({
      list,
      follow,
      handlers: { onScroll, onContentSizeChange: settle, onLayout: settle, scrollEventThrottle: 32 },
    }),
    [follow, onScroll, settle],
  )
}
