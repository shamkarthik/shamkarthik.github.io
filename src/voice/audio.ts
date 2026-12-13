/**
 * Shared audio pipeline for the Live session.
 *
 * Owning the graph gives explicit echo cancellation constraints, a pull-based
 * playback worklet with a ~100 ms prebuffer (no gaps when the main thread is
 * busy), and a fixed 24 kHz output matching the Live API.
 */

import { getAudioContextConstructor, takeUnlockedAudio } from "./unlock"

export const CAPTURE_WORKLET = `
class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 512;
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (input && input.length > 0) {
      const channel = input[0];
      for (let i = 0; i < channel.length; i += 1) {
        this.buffer[this.bufferIndex++] = channel[i];
        if (this.bufferIndex >= this.bufferSize) {
          this.port.postMessage({ type: "audio", data: this.buffer.slice() });
          this.bufferIndex = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("audio-capture-processor", AudioCaptureProcessor);
`

export const PLAYBACK_WORKLET = `
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.audioQueue = [];
    this.currentOffset = 0;
    this.queued = 0;
    this.playing = false;
    this.prebuffer = Math.max(960, Math.round(sampleRate * 0.12));
    this.port.onmessage = (event) => {
      if (event.data === "interrupt") {
        this.audioQueue = [];
        this.currentOffset = 0;
        this.queued = 0;
        this.playing = false;
      } else if (event.data instanceof Float32Array) {
        this.audioQueue.push(event.data);
        this.queued += event.data.length;
      }
    };
  }

  process(inputs, outputs) {
    const output = outputs[0];
    if (output.length === 0) return true;
    const channel = output[0];

    if (!this.playing) {
      if (this.queued < this.prebuffer) {
        channel.fill(0);
        return true;
      }
      this.playing = true;
    }

    let outputIndex = 0;

    while (outputIndex < channel.length && this.audioQueue.length > 0) {
      const current = this.audioQueue[0];
      if (!current || current.length === 0) {
        this.audioQueue.shift();
        this.currentOffset = 0;
        continue;
      }

      const remainingOutput = channel.length - outputIndex;
      const remainingBuffer = current.length - this.currentOffset;
      const copyLength = Math.min(remainingOutput, remainingBuffer);

      for (let i = 0; i < copyLength; i += 1) {
        channel[outputIndex++] = current[this.currentOffset++];
      }
      this.queued -= copyLength;

      if (this.currentOffset >= current.length) {
        this.audioQueue.shift();
        this.currentOffset = 0;
      }
    }

    if (this.audioQueue.length === 0) this.playing = false;

    while (outputIndex < channel.length) {
      channel[outputIndex++] = 0;
    }

    return true;
  }
}
registerProcessor("pcm-processor", PCMProcessor);
`

export const CAPTURE_CONSTRAINTS: MediaTrackConstraints = {
  sampleRate: { ideal: 16000 },
  channelCount: { ideal: 1 },
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
}

export const OUTPUT_SAMPLE_RATE = 24000
export const INPUT_SAMPLE_RATE = 16000

export function float32ToPcm16(input: Float32Array): ArrayBuffer {
  const output = new Int16Array(input.length)
  for (let index = 0; index < input.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, input[index]))
    output[index] = sample * 0x7fff
  }
  return output.buffer
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ""
  for (let index = 0; index < bytes.byteLength; index += 1) {
    binary += String.fromCharCode(bytes[index])
  }
  return btoa(binary)
}

export function pcm16ToFloat32(buffer: ArrayBuffer): Float32Array {
  const view = new DataView(buffer)
  const length = Math.floor(buffer.byteLength / 2)
  const output = new Float32Array(length)
  for (let index = 0; index < length; index += 1) {
    output[index] = view.getInt16(index * 2, true) / 0x8000
  }
  return output
}

export function decodeBase64(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes.buffer
}

/**
 * Stateful sample-rate converter. Safari/iOS often refuse the requested
 * AudioContext rate and hand back the hardware rate (44.1 or 48 kHz), so both
 * capture and playback are converted explicitly instead of trusting the context.
 */
export class StreamResampler {
  private tail = new Float32Array(0)
  private position = 0
  private readonly fromRate: number
  private readonly toRate: number

  constructor(fromRate: number, toRate: number) {
    this.fromRate = fromRate
    this.toRate = toRate
  }

  reset(): void {
    this.tail = new Float32Array(0)
    this.position = 0
  }

  process(input: Float32Array): Float32Array {
    if (this.fromRate === this.toRate) return input

    const buffer = new Float32Array(this.tail.length + input.length)
    buffer.set(this.tail)
    buffer.set(input, this.tail.length)

    const ratio = this.fromRate / this.toRate
    const output = new Float32Array(Math.max(1, Math.ceil((buffer.length - this.position) / ratio)))
    let index = 0
    let position = this.position

    if (ratio > 1) {
      // Decimation: average each source window so 48 kHz does not alias.
      while (position + ratio <= buffer.length && index < output.length) {
        const start = Math.floor(position)
        const end = Math.min(buffer.length, Math.max(start + 1, Math.floor(position + ratio)))
        let sum = 0
        for (let sample = start; sample < end; sample += 1) sum += buffer[sample]
        output[index++] = sum / (end - start)
        position += ratio
      }
    } else {
      // Interpolation: cheap linear upsample for 24 kHz -> 44.1/48 kHz.
      while (position + 1 < buffer.length && index < output.length) {
        const floor = Math.floor(position)
        const fraction = position - floor
        output[index++] = buffer[floor] + (buffer[floor + 1] - buffer[floor]) * fraction
        position += ratio
      }
    }

    const consumed = Math.min(Math.floor(position), buffer.length)
    this.tail = buffer.slice(consumed)
    this.position = position - consumed
    return output.subarray(0, index)
  }
}

export function micErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name ?? ""
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Microphone access is blocked. Allow it in your browser's site settings, then press Enable mic again — or keep listening without a mic."
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No microphone was found. Connect one and press Enable mic again."
    case "NotReadableError":
    case "TrackStartError":
      return "Your microphone is busy in another app. Close it and press Enable mic again."
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "This browser rejected the microphone settings. Try the latest Chrome, Edge or Safari."
    case "SecurityError":
      return "Microphone input needs an https connection. You can still hear the intro."
    case "AbortError":
      return "The microphone start was interrupted. Press Enable mic again."
    case "NotSupportedError":
      return "This browser can't stream microphone audio. Try the latest Chrome, Edge or Safari."
    default:
      return error instanceof Error && error.message
        ? error.message
        : "Couldn't start the microphone. Check browser permissions and try again."
  }
}

async function openMicrophone(): Promise<MediaStream> {
  if (!window.isSecureContext) {
    throw new Error("Microphone input needs an https connection. You can still hear the intro.")
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    const inAppBrowser = /FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(navigator.userAgent)
    throw new Error(
      inAppBrowser
        ? "Microphone isn't available in this in-app browser. Open the site in Safari or Chrome."
        : "This browser can't access the microphone. Try the latest Chrome, Edge or Safari.",
    )
  }

  const attempts: MediaStreamConstraints[] = [
    { audio: CAPTURE_CONSTRAINTS },
    { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
    { audio: true },
  ]

  let lastError: unknown
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints)
    } catch (error) {
      lastError = error
      const name = (error as { name?: string }).name
      if (
        name === "NotAllowedError" ||
        name === "PermissionDeniedError" ||
        name === "SecurityError" ||
        name === "NotFoundError"
      ) {
        break
      }
    }
  }
  throw lastError
}

export async function addWorklet(context: AudioContext, module: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([module], { type: "application/javascript" }))
  try {
    await context.audioWorklet.addModule(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export interface AudioGraph {
  playbackContext: AudioContext
  playbackNode: AudioWorkletNode
  playbackResampler?: StreamResampler
  captureContext?: AudioContext
  captureNode?: AudioWorkletNode
  captureSource?: MediaStreamAudioSourceNode
  mediaStream?: MediaStream
}

const UNSUPPORTED_AUDIO = "This browser can't play live audio. Try the latest Chrome, Edge or Safari."

/** Output-only graph: the assistant can speak before the visitor enables a mic. */
export async function createPlaybackGraph(): Promise<AudioGraph> {
  const Constructor = getAudioContextConstructor()
  if (!Constructor) throw new Error(UNSUPPORTED_AUDIO)

  const primed = takeUnlockedAudio()
  let playbackContext: AudioContext
  if (primed && primed.state !== "closed") {
    playbackContext = primed
  } else {
    try {
      playbackContext = new Constructor({ sampleRate: OUTPUT_SAMPLE_RATE })
    } catch {
      playbackContext = new Constructor()
    }
  }

  if (!playbackContext.audioWorklet) throw new Error(UNSUPPORTED_AUDIO)
  if (playbackContext.state === "suspended") await playbackContext.resume().catch(() => undefined)

  await addWorklet(playbackContext, PLAYBACK_WORKLET)
  const playbackNode = new AudioWorkletNode(playbackContext, "pcm-processor")
  playbackNode.connect(playbackContext.destination)

  // iOS suspends audio after calls and route changes; recover when it can.
  playbackContext.addEventListener("statechange", () => {
    if (playbackContext.state === "suspended") void playbackContext.resume().catch(() => undefined)
  })

  return {
    playbackContext,
    playbackNode,
    playbackResampler:
      playbackContext.sampleRate === OUTPUT_SAMPLE_RATE
        ? undefined
        : new StreamResampler(OUTPUT_SAMPLE_RATE, playbackContext.sampleRate),
  }
}

/** Send 24 kHz PCM from the Live API at whatever rate the context is running. */
export function sendPlayback(graph: AudioGraph | null, samples: Float32Array): void {
  if (!graph) return
  const chunk = graph.playbackResampler ? graph.playbackResampler.process(samples) : samples
  if (chunk.length > 0) graph.playbackNode.port.postMessage(chunk)
}

export function interruptPlayback(graph: AudioGraph | null): void {
  if (!graph) return
  graph.playbackResampler?.reset()
  graph.playbackNode.port.postMessage("interrupt")
}

/**
 * Capture posts base64 PCM chunks to `onChunk`; playback accepts Float32Array
 * chunks and "interrupt" on the worklet port. Capture reuses the playback
 * context so Safari does not need a second gesture to resume it.
 */
export async function startMicrophone(
  graph: AudioGraph,
  onChunk: (base64: string) => void,
  onVoice?: (rms: number) => void,
  onEnded?: () => void,
): Promise<void> {
  if (graph.mediaStream) return
  const mediaStream = await openMicrophone()

  const captureContext = graph.playbackContext
  if (!captureContext.audioWorklet) {
    mediaStream.getTracks().forEach((track) => track.stop())
    throw new Error(UNSUPPORTED_AUDIO)
  }
  if (captureContext.state === "suspended") await captureContext.resume().catch(() => undefined)
  await addWorklet(captureContext, CAPTURE_WORKLET)

  const captureNode = new AudioWorkletNode(captureContext, "audio-capture-processor")
  const resampler =
    captureContext.sampleRate === INPUT_SAMPLE_RATE
      ? undefined
      : new StreamResampler(captureContext.sampleRate, INPUT_SAMPLE_RATE)

  captureNode.port.onmessage = (event: MessageEvent<{ type: string; data: Float32Array }>) => {
    if (event.data.type !== "audio") return
    const samples = event.data.data
    if (onVoice) {
      let sum = 0
      for (let index = 0; index < samples.length; index += 1) sum += samples[index] * samples[index]
      onVoice(Math.sqrt(sum / Math.max(1, samples.length)))
    }
    const chunk = resampler ? resampler.process(samples) : samples
    if (chunk.length > 0) onChunk(arrayBufferToBase64(float32ToPcm16(chunk)))
  }

  const captureSource = captureContext.createMediaStreamSource(mediaStream)
  captureSource.connect(captureNode)

  // Some browsers do not pull from an AudioWorkletNode that is not connected to
  // a destination. A zero-gain path keeps the graph alive without feedback.
  const silentGain = captureContext.createGain()
  silentGain.gain.value = 0
  captureNode.connect(silentGain)
  silentGain.connect(captureContext.destination)

  captureContext.addEventListener("statechange", () => {
    if (captureContext.state === "suspended") void captureContext.resume().catch(() => undefined)
  })

  for (const track of mediaStream.getAudioTracks()) {
    track.addEventListener("ended", () => onEnded?.(), { once: true })
  }

  graph.captureContext = captureContext
  graph.captureNode = captureNode
  graph.captureSource = captureSource
  graph.mediaStream = mediaStream
}

export function teardownAudioGraph(graph: AudioGraph | null): void {
  if (!graph) return
  graph.captureSource?.disconnect()
  graph.captureNode?.disconnect()
  graph.mediaStream?.getTracks().forEach((track) => track.stop())
  void graph.playbackContext.close()
  if (graph.captureContext && graph.captureContext !== graph.playbackContext) {
    void graph.captureContext.close()
  }
}
