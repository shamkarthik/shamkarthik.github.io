/**
 * Shared audio pipeline for the Live session.
 *
 * Owning the graph gives explicit echo cancellation constraints, a pull-based
 * playback worklet with a ~100 ms prebuffer (no gaps when the main thread is
 * busy), and a fixed 24 kHz output matching the Live API.
 */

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
    this.prebuffer = 2400;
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
  sampleRate: 16000,
  channelCount: 1,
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
  captureContext?: AudioContext
  captureNode?: AudioWorkletNode
  captureSource?: MediaStreamAudioSourceNode
  mediaStream?: MediaStream
}

/** Output-only graph: the assistant can speak before the visitor enables a mic. */
export async function createPlaybackGraph(): Promise<AudioGraph> {
  const playbackContext = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE })
  await playbackContext.resume()
  await addWorklet(playbackContext, PLAYBACK_WORKLET)
  const playbackNode = new AudioWorkletNode(playbackContext, "pcm-processor")
  playbackNode.connect(playbackContext.destination)
  return { playbackContext, playbackNode }
}

/**
 * Capture posts base64 PCM chunks to `onChunk`; playback accepts Float32Array
 * chunks and "interrupt" on the worklet port.
 */
export async function startMicrophone(
  graph: AudioGraph,
  onChunk: (base64: string) => void,
  onVoice?: (rms: number) => void,
): Promise<void> {
  if (graph.mediaStream) return
  const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: CAPTURE_CONSTRAINTS })

  const captureContext = new AudioContext({ sampleRate: INPUT_SAMPLE_RATE })
  await captureContext.resume()
  await addWorklet(captureContext, CAPTURE_WORKLET)
  const captureNode = new AudioWorkletNode(captureContext, "audio-capture-processor")
  captureNode.port.onmessage = (event: MessageEvent<{ type: string; data: Float32Array }>) => {
    if (event.data.type !== "audio") return
    const samples = event.data.data
    if (onVoice) {
      let sum = 0
      for (let index = 0; index < samples.length; index += 1) sum += samples[index] * samples[index]
      onVoice(Math.sqrt(sum / Math.max(1, samples.length)))
    }
    onChunk(arrayBufferToBase64(float32ToPcm16(samples)))
  }

  const captureSource = captureContext.createMediaStreamSource(mediaStream)
  captureSource.connect(captureNode)

  // Some browsers do not pull from an AudioWorkletNode that is not connected to
  // a destination. A zero-gain path keeps the graph alive without feedback.
  const silentGain = captureContext.createGain()
  silentGain.gain.value = 0
  captureNode.connect(silentGain)
  silentGain.connect(captureContext.destination)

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
  if (graph.captureContext) void graph.captureContext.close()
}
