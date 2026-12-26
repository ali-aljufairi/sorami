import { View } from "react-native"
import { Image } from "expo-image"
import { useMochi } from "@/hooks/use-mochi"
import type { Outfit } from "@/lib/wardrobe"
import { BehindMochi, OnMochi } from "./mochi/accessories"

const poses = {
  hello: require("@assets/images/mochi-hello.png"),
  cheer: require("@assets/images/mochi-cheer.png"),
  think: require("@assets/images/mochi-think.png"),
}

export type MochiPose = keyof typeof poses
type Props = { pose?: MochiPose; width?: number; alt?: string }

export function Mochi({ pose = "hello", width = 160, alt }: Props) {
  return (
    <Image
      source={poses[pose]}
      style={{ width, height: (width * 569) / 640 }}
      contentFit="contain"
      accessible={!!alt}
      accessibilityLabel={alt}
    />
  )
}

export function DressedMochi({ pose, width = 160, alt, headwear, neckwear }: Props & Outfit) {
  return (
    <View
      accessible={!!alt}
      accessibilityRole={alt ? "image" : undefined}
      accessibilityLabel={alt}
      style={{ width, height: (width * 569) / 640 }}
    >
      <BehindMochi neckwear={neckwear} />
      <Mochi pose={pose} width={width} />
      <OnMochi headwear={headwear} neckwear={neckwear} />
    </View>
  )
}

export function LearnerMochi(props: Props) {
  const { data } = useMochi()
  return <DressedMochi {...props} headwear={data?.headwear ?? "none"} neckwear={data?.neckwear ?? "none"} />
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Image
      source={require("@assets/images/logo.png")}
      style={{ width: size, height: size }}
      accessible={false}
    />
  )
}
