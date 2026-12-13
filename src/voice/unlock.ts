/**
 * Tiny, statically imported audio unlocker.
 *
 * Safari only allows an AudioContext to start from inside a user gesture, and
 * the gesture is lost as soon as we await the dynamic voice chunk. Creating and
 * resuming the context synchronously on click, then handing it to the speech
 * graph, keeps iOS and Firefox happy.
 */

type AudioContextConstructor = typeof AudioContext
type AudioContextWindow = Window & {
  AudioContext?: AudioContextConstructor
  webkitAudioContext?: AudioContextConstructor
}

let unlocked: AudioContext | null = null

export function getAudioContextConstructor(): typeof AudioContext | null {
  const scope = window as AudioContextWindow
  return scope.AudioContext ?? scope.webkitAudioContext ?? null
}

export function unlockAudio(): AudioContext | null {
  const Constructor = getAudioContextConstructor()
  if (!Constructor) return null

  if (!unlocked || unlocked.state === "closed") {
    try {
      unlocked = new Constructor({ sampleRate: 24000 })
    } catch {
      unlocked = new Constructor()
    }
  }

  if (unlocked.state === "suspended") void unlocked.resume().catch(() => undefined)

  // iOS needs one silent source inside the gesture before later buffers play.
  try {
    const buffer = unlocked.createBuffer(1, 1, unlocked.sampleRate)
    const source = unlocked.createBufferSource()
    source.buffer = buffer
    source.connect(unlocked.destination)
    source.start(0)
  } catch {
    /* the resume above is enough for other browsers */
  }

  return unlocked
}

export function takeUnlockedAudio(): AudioContext | null {
  if (unlocked?.state === "closed") {
    unlocked = null
    return null
  }
  const context = unlocked
  unlocked = null
  return context
}
