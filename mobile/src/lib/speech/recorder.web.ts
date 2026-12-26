import { audioLevel, sampleRate, wavHeaderSize } from "./audio"

type RecordedFile = { uri: string; blob: Blob; revoked?: boolean }
export type Clip = { file: RecordedFile; duration: number }

export const uploadable = ({ file }: Clip) => file.blob

export function deleteFile(file?: RecordedFile) {
  if (!file || file.revoked) return
  file.revoked = true
  URL.revokeObjectURL(file.uri)
}

function wav(samples: Int16Array[]) {
  const size = samples.reduce((total, part) => total + part.byteLength, 0)
  const header = new DataView(new ArrayBuffer(wavHeaderSize))
  const text = (offset: number, value: string) =>
    [...value].forEach((letter, index) => header.setUint8(offset + index, letter.charCodeAt(0)))
  text(0, "RIFF")
  header.setUint32(4, wavHeaderSize - 8 + size, true)
  text(8, "WAVEfmt ")
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  text(36, "data")
  header.setUint32(40, size, true)
  return new Blob([header, ...samples] as BlobPart[], { type: "audio/wav" })
}

export async function startRecorder(onLevel: (level: number) => void) {
  const media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
  const context = new AudioContext({ sampleRate })
  const source = context.createMediaStreamSource(media)
  const processor = context.createScriptProcessor(4096, 1, 1)
  const samples: Int16Array[] = []
  let lastBuffer = Date.now()
  processor.onaudioprocess = ({ inputBuffer }) => {
    lastBuffer = Date.now()
    const part = Int16Array.from(inputBuffer.getChannelData(0), (value) =>
      Math.round(Math.max(-1, Math.min(1, value)) * 32767),
    )
    samples.push(part)
    onLevel(audioLevel(part))
  }
  source.connect(processor)
  processor.connect(context.destination)

  function cancel() {
    processor.disconnect()
    source.disconnect()
    media.getTracks().forEach((track) => track.stop())
    if (context.state !== "closed") void context.close()
  }
  return {
    startedAt: Date.now(),
    silentFor: () => Date.now() - lastBuffer,
    cancel,
    async stop(): Promise<Clip> {
      cancel()
      const length = samples.reduce((total, part) => total + part.length, 0)
      if (!length) throw new Error("Empty recording")
      const blob = wav(samples)
      return { file: { uri: URL.createObjectURL(blob), blob }, duration: Math.floor(length / sampleRate) }
    },
  }
}

export type Recorder = Awaited<ReturnType<typeof startRecorder>>
