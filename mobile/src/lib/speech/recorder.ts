import { AudioModule } from "expo-audio"
import { randomUUID } from "expo-crypto"
import { Directory, File, Paths } from "expo-file-system"
import { setRecordingMode } from "@/lib/audio"
import { audioLevel, sampleRate, wavHeaderSize } from "./audio"

export type Clip = { file: File; duration: number }

const folder = () => new Directory(Paths.cache, "speech-study")
let cleaned = false

export const uploadable = ({ file }: Clip) =>
  ({ name: "recording.wav", type: "audio/wav", bytes: () => file.bytes() }) as unknown as Blob

export function deleteFile(file?: File) {
  try {
    if (file?.exists) file.delete()
  } catch {}
}

function prepareFile() {
  const directory = folder()
  if (!cleaned && directory.exists) directory.delete()
  cleaned = true
  directory.create({ intermediates: true, idempotent: true })
  return new File(directory, `recording-${randomUUID()}.wav`)
}

export async function startRecorder(onLevel: (level: number) => void) {
  const file = prepareFile()
  const stream = new AudioModule.AudioStream({ sampleRate, channels: 1, encoding: "int16" })
  let lastBuffer = Date.now()
  let open = true
  const subscription = stream.addListener("audioStreamBuffer", ({ data }) => {
    lastBuffer = Date.now()
    onLevel(audioLevel(new Int16Array(data)))
  })

  function close() {
    if (!open) return
    open = false
    subscription.remove()
    try {
      stream.stop()
    } finally {
      stream.release()
      setRecordingMode(false).catch(() => {})
    }
  }
  function cancel() {
    close()
    deleteFile(file)
  }

  try {
    await setRecordingMode(true)
    await stream.start()
    await stream.startFileRecordingAsync({ uri: file.uri, format: "wav" })
  } catch (error) {
    cancel()
    throw error
  }
  return {
    startedAt: Date.now(),
    silentFor: () => Date.now() - lastBuffer,
    cancel,
    async stop(): Promise<Clip> {
      try {
        const { size, duration } = await stream.stopFileRecordingAsync()
        close()
        if (size <= wavHeaderSize) throw new Error("Empty recording")
        return { file, duration: Math.floor(duration) }
      } catch (error) {
        cancel()
        throw error
      }
    },
  }
}

export type Recorder = Awaited<ReturnType<typeof startRecorder>>
