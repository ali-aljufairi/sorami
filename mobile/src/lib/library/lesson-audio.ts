import type { AudioSource } from "expo-audio"

const clips: Record<string, AudioSource[]> = {
  hiragana: [
    require("@assets/lessons/hiragana-0.mp3"),
    require("@assets/lessons/hiragana-1.mp3"),
    require("@assets/lessons/hiragana-2.mp3"),
    require("@assets/lessons/hiragana-3.mp3"),
    require("@assets/lessons/hiragana-4.mp3"),
  ],
  "jlpt-n5": [
    require("@assets/lessons/jlpt-n5-0.mp3"),
    require("@assets/lessons/jlpt-n5-1.mp3"),
    require("@assets/lessons/jlpt-n5-2.mp3"),
    require("@assets/lessons/jlpt-n5-3.mp3"),
    require("@assets/lessons/jlpt-n5-4.mp3"),
  ],
  "jlpt-n4": [
    require("@assets/lessons/jlpt-n4-0.mp3"),
    require("@assets/lessons/jlpt-n4-1.mp3"),
    require("@assets/lessons/jlpt-n4-2.mp3"),
    require("@assets/lessons/jlpt-n4-3.mp3"),
    require("@assets/lessons/jlpt-n4-4.mp3"),
  ],
  "jlpt-n3": [
    require("@assets/lessons/jlpt-n3-0.mp3"),
    require("@assets/lessons/jlpt-n3-1.mp3"),
    require("@assets/lessons/jlpt-n3-2.mp3"),
    require("@assets/lessons/jlpt-n3-3.mp3"),
    require("@assets/lessons/jlpt-n3-4.mp3"),
  ],
  "jlpt-n2": [
    require("@assets/lessons/jlpt-n2-0.mp3"),
    require("@assets/lessons/jlpt-n2-1.mp3"),
    require("@assets/lessons/jlpt-n2-2.mp3"),
    require("@assets/lessons/jlpt-n2-3.mp3"),
    require("@assets/lessons/jlpt-n2-4.mp3"),
  ],
  "jlpt-n1": [
    require("@assets/lessons/jlpt-n1-0.mp3"),
    require("@assets/lessons/jlpt-n1-1.mp3"),
    require("@assets/lessons/jlpt-n1-2.mp3"),
    require("@assets/lessons/jlpt-n1-3.mp3"),
    require("@assets/lessons/jlpt-n1-4.mp3"),
  ],
}

export const lessonClip = (slug: string, index: number) => clips[slug]?.[index]
