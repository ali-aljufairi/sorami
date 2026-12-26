import { memo, useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react"
import { PixelRatio, Platform, View } from "react-native"
import { GestureDetector, usePanGesture } from "react-native-gesture-handler"
import Animated, { useAnimatedProps, useSharedValue } from "react-native-reanimated"
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets"
import Svg, { Path, Rect } from "react-native-svg"
import { inkColor, strokePath, strokeWidth, type Point, type Stroke } from "@/lib/drawing/ink"
import { useTheme } from "@/lib/theme"
import { Text } from "@/components/ui"

const LivePath = Animated.createAnimatedComponent(Path)
const paper = "#ffffff"
const emptyPath = "M0 0"
const round = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const

export type CanvasHandle = { exportInk: () => Promise<string> }
type Size = { width: number; height: number }
type Props = {
  ref: Ref<CanvasHandle>
  image: Size
  width: number
  strokes: Stroke[]
  erase: boolean
  disabled: boolean
  drawing: boolean
  crossed: boolean
  label: string
  onBegin: () => void
  onEnd: (points: Point[]) => void
}

const Ink = memo(function Ink({ strokes, image }: { strokes: Stroke[]; image: Size }) {
  return (
    <>
      <Rect width={image.width} height={image.height} fill={paper} />
      {strokes.map((stroke, index) => (
        <Path
          key={index}
          {...round}
          d={strokePath(stroke.points)}
          stroke={stroke.erase ? paper : inkColor}
          strokeWidth={strokeWidth(stroke.erase)}
        />
      ))}
    </>
  )
})

function renderImage(svg: Svg | null, size: Size) {
  return new Promise<string>((resolve, reject) => {
    if (!svg) return reject(new Error("Drawing unavailable"))
    const timer = setTimeout(() => reject(new Error("Image export timed out")), 6000)
    svg.toDataURL((data?: string) => {
      clearTimeout(timer)
      const image = data?.replace(/\s/g, "")
      if (image) resolve(image)
      else reject(new Error("Image export unavailable"))
    }, size)
  })
}

export function DrawingCanvas({
  ref,
  image,
  width,
  strokes,
  erase,
  disabled,
  drawing,
  crossed,
  label,
  onBegin,
  onEnd,
}: Props) {
  const theme = useTheme()
  const output = useRef<Svg>(null)
  const points = useSharedValue<Point[]>([])
  const live = useSharedValue(emptyPath)
  const active = useSharedValue(false)
  const scale = image.width / width
  const height = image.height / scale
  const viewBox = `0 0 ${image.width} ${image.height}`
  const ratio = PixelRatio.get()
  const exported = { width: Math.round(image.width / ratio), height: Math.round(image.height / ratio) }

  useImperativeHandle(ref, () => ({
    exportInk: () => renderImage(output.current, Platform.OS === "ios" ? exported : image),
  }))

  useLayoutEffect(() => {
    scheduleOnUI(() => {
      "worklet"
      if (!active.value) live.value = emptyPath
    })
  }, [strokes, active, live])

  const gesture = usePanGesture({
    enabled: !disabled,
    minDistance: 0,
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    onBegin: (event) => {
      "worklet"
      const x = event.x * scale
      const y = event.y * scale
      active.value = true
      points.value = [{ x, y }]
      live.value = `M${x} ${y}L${x} ${y}`
      scheduleOnRN(onBegin)
    },
    onUpdate: (event) => {
      "worklet"
      if (!active.value) return
      const x = event.x * scale
      const y = event.y * scale
      points.value = [...points.value, { x, y }]
      live.value += `L${x} ${y}`
    },
    onFinalize: () => {
      "worklet"
      if (!active.value) return
      active.value = false
      scheduleOnRN(onEnd, points.value)
    },
  })
  const animatedProps = useAnimatedProps(() => ({ d: live.value }))
  const guide = { position: "absolute", borderColor: theme.blue + "40", borderStyle: "dashed" } as const

  return (
    <View
      style={{
        width: width + 2,
        height: height + 2,
        alignSelf: "center",
        borderWidth: 1,
        borderColor: theme.input,
        backgroundColor: paper,
        overflow: "hidden",
      }}
    >
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute" }}
      >
        <Svg ref={output} {...exported} viewBox={viewBox} preserveAspectRatio="none">
          <Ink strokes={strokes} image={image} />
        </Svg>
      </View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={label}
          style={{ width, height, backgroundColor: paper }}
        >
          <Svg width={width} height={height} viewBox={viewBox} pointerEvents="none">
            <Ink strokes={strokes} image={image} />
            <LivePath
              {...round}
              animatedProps={animatedProps}
              stroke={erase ? paper : inkColor}
              strokeWidth={strokeWidth(erase)}
            />
          </Svg>
        </View>
      </GestureDetector>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", width, height, alignItems: "center", justifyContent: "center" }}
      >
        <View style={[guide, { left: 0, right: 0, top: height / 2, borderTopWidth: 1 }]} />
        {crossed && <View style={[guide, { top: 0, bottom: 0, left: width / 2, borderLeftWidth: 1 }]} />}
        {!strokes.length && !drawing && (
          <Text
            size="sm"
            style={{
              backgroundColor: paper,
              color: theme.deepBlue,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            Draw here
          </Text>
        )}
      </View>
    </View>
  )
}
