import { getApps, initializeApp } from "firebase/app"
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check"
import { getAI, GoogleAIBackend, type AI } from "firebase/ai"
import { appCheckDebugToken, appCheckSiteKey, firebaseConfig } from "./config"

let cached: AI | null = null
let appCheckReady = false

/**
 * Firebase is only touched once the visitor asks for voice, so the SDK stays in
 * its own lazily imported chunk.
 */
export function getFirebaseAI(): AI {
  if (cached) return cached

  const app = getApps()[0] ?? initializeApp(firebaseConfig)

  if (!appCheckReady && (appCheckSiteKey || appCheckDebugToken)) {
    appCheckReady = true
    if (appCheckDebugToken) {
      ;(self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
        appCheckDebugToken === "true" ? true : appCheckDebugToken
    }
    try {
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey || "appcheck-debug"),
        isTokenAutoRefreshEnabled: true,
      })
    } catch {
      // Hot reload can re-initialise App Check; the existing instance is fine.
    }
  }

  // Live models use App Check replay protection, which only accepts limited-use tokens.
  cached = getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true })
  return cached
}
