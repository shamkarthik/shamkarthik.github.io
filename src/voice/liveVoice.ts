import {
  getLiveGenerativeModel,
  ResponseModality,
  type FunctionResponse,
  type LiveSession,
  type Tool,
} from "firebase/ai"
import {
  createPlaybackGraph,
  decodeBase64,
  interruptPlayback,
  micErrorMessage,
  pcm16ToFloat32,
  sendPlayback,
  startMicrophone,
  teardownAudioGraph,
  type AudioGraph,
} from "./audio"
import { fallbackModel, liveModel, voiceName } from "./config"
import { getFirebaseAI } from "./firebase"
import { OPENING, VOICE_PROMPT } from "./profile"

export type VoiceStatus = "connecting" | "live" | "ended" | "error"

export interface VoiceTurn {
  user: string
  model: string
}

export interface VoiceCallbacks {
  onStatus: (status: VoiceStatus) => void
  onTurn: (turn: VoiceTurn) => void
  onError: (message: string) => void
  onNavigate?: (section: string) => void
  onMic?: (enabled: boolean) => void
}

const SECTIONS = ["top", "story", "work", "experience", "skills", "writing", "contact"]

const SCROLL_TOOL: Tool = {
  functionDeclarations: [
    {
      name: "scroll_to_section",
      description:
        "Scroll the portfolio page to the section that matches the answer. Call once per answer, before or while speaking about that section.",
      parameters: {
        type: "object",
        properties: {
          section: {
            type: "string",
            enum: SECTIONS,
            description: "The section of the page to bring into view.",
          },
        },
        required: ["section"],
      },
    },
  ],
}

function looksLikeUnavailableModel(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /not found|not supported|unsupported|invalid argument|404|400/i.test(message) && /model/i.test(message)
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export class PortfolioVoice {
  private session: LiveSession | null = null
  private audio: AudioGraph | null = null
  private closed = false
  private socketOpen = false
  private currentUser = ""
  private currentModel = ""
  private speakingUntil = 0
  private muteUntil = 0
  private bargeFrames = 0
  private bargeCooldown = 0

  private callbacks: VoiceCallbacks

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks
  }

  async start(): Promise<void> {
    try {
      await this.connect(liveModel)
    } catch (error) {
      const fallback = fallbackModel.trim()
      if (!fallback || fallback === liveModel || !looksLikeUnavailableModel(error)) throw error
      await this.connect(fallback)
    }
  }

  private async connect(modelName: string): Promise<void> {
    if (this.session) await this.stop()

    this.closed = false
    this.callbacks.onStatus("connecting")

    const ai = getFirebaseAI()
    const model = getLiveGenerativeModel(ai, {
      model: modelName,
      generationConfig: {
        responseModalities: [ResponseModality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        contextWindowCompression: { slidingWindow: {} },
      },
      systemInstruction: VOICE_PROMPT,
      tools: [SCROLL_TOOL],
    })

    const session = await model.connect({})
    this.session = session
    this.socketOpen = true

    try {
      await this.startPlayback()
      void this.receiveLoop(session)
      await session.send([OPENING], true)
    } catch (error) {
      await this.stop()
      throw error
    }
  }

  async stop(): Promise<void> {
    this.closed = true
    this.socketOpen = false
    teardownAudioGraph(this.audio)
    this.audio = null
    await this.session?.close().catch(() => undefined)
    this.session = null
    this.callbacks.onMic?.(false)
    this.callbacks.onStatus("ended")
  }

  private async startPlayback(): Promise<void> {
    if (!this.session || this.closed) return
    this.audio = await createPlaybackGraph()
    this.callbacks.onStatus("live")
  }

  /**
   * The intro plays before this is called. Only after an explicit click do we
   * ask the browser for the microphone and start streaming audio upstream.
   */
  async enableMicrophone(): Promise<void> {
    if (this.closed || !this.audio) {
      this.callbacks.onError("Start the intro first, then enable the microphone.")
      return
    }
    try {
      await startMicrophone(
        this.audio,
        (base64) => {
          if (!this.session || this.closed || !this.socketOpen) return
          void this.session
            .sendAudioRealtime({ mimeType: "audio/pcm;rate=16000", data: base64 })
            .catch(() => undefined)
        },
        (rms) => this.detectBargeIn(rms),
        () => {
          this.callbacks.onMic?.(false)
          if (!this.closed) {
            this.callbacks.onError("The microphone was disconnected. Press Enable mic to reconnect.")
          }
        },
      )
      this.callbacks.onMic?.(true)
    } catch (error) {
      this.callbacks.onMic?.(false)
      this.callbacks.onError(micErrorMessage(error))
    }
  }

  /**
   * AI Logic exposes no VAD knobs, so the server can take a beat to notice an
   * interruption. Cut our own playback as soon as the visitor clearly talks over
   * the assistant; the server turn follows on its own.
   */
  private detectBargeIn(rms: number): void {
    if (Date.now() < this.bargeCooldown) return
    if (Date.now() > this.speakingUntil) {
      this.bargeFrames = 0
      return
    }
    this.bargeFrames = rms > 0.12 ? this.bargeFrames + 1 : 0
    if (this.bargeFrames < 6) return
    this.bargeFrames = 0
    this.speakingUntil = 0
    this.muteUntil = Date.now() + 600
    this.bargeCooldown = Date.now() + 900
    interruptPlayback(this.audio)
  }

  private flushTranscript(): void {
    const user = this.currentUser.trim()
    const model = this.currentModel.trim()
    this.currentUser = ""
    this.currentModel = ""
    if (user || model) this.callbacks.onTurn({ user, model })
  }

  private async receiveLoop(session: LiveSession): Promise<void> {
    try {
      for await (const message of session.receive()) {
        if (this.closed) break

        if (message.type === "toolCall") {
          const responses: FunctionResponse[] = []
          for (const call of message.functionCalls) {
            if (call.name !== "scroll_to_section") continue
            const requested = (call.args as { section?: string } | undefined)?.section
            const section = requested && SECTIONS.includes(requested) ? requested : "top"
            this.callbacks.onNavigate?.(section)
            responses.push({
              ...(call.id ? { id: call.id } : {}),
              name: call.name,
              response: { result: `the page is now showing the ${section} section` },
            })
          }
          if (responses.length && this.socketOpen) {
            await session.sendFunctionResponses(responses).catch(() => undefined)
          }
          continue
        }

        if (message.type === "serverContent") {
          if (message.inputTranscription?.text) this.currentUser += message.inputTranscription.text
          if (message.outputTranscription?.text) this.currentModel += message.outputTranscription.text

          if (message.modelTurn?.parts) {
            for (const part of message.modelTurn.parts) {
              const inline = (part as { inlineData?: { data?: string } }).inlineData
              if (!inline?.data) continue
              if (Date.now() < this.muteUntil) continue
              this.speakingUntil = Date.now() + 900
              const pcm = pcm16ToFloat32(decodeBase64(inline.data))
              sendPlayback(this.audio, pcm)
            }
          }

          if (message.interrupted) {
            this.currentModel = ""
            interruptPlayback(this.audio)
          }

          if (message.turnComplete) this.flushTranscript()
          continue
        }

        if (message.type === "goingAwayNotice") break
      }
    } catch (error) {
      this.socketOpen = false
      teardownAudioGraph(this.audio)
      this.audio = null
      if (!this.closed) {
        this.callbacks.onError(describe(error))
        this.callbacks.onStatus("error")
      }
      return
    }

    this.socketOpen = false
    teardownAudioGraph(this.audio)
    this.audio = null

    if (!this.closed) {
      this.callbacks.onError("The live session ended. Start a new one to keep talking.")
      this.callbacks.onMic?.(false)
      this.callbacks.onStatus("ended")
    }
  }
}
