export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export function isVoiceConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId)
}

export const liveModel = import.meta.env.VITE_GEMINI_LIVE_MODEL || "gemini-3.8-live"
export const fallbackModel = "gemini-3.8-live"
export const voiceName = import.meta.env.VITE_GEMINI_VOICE || "Achird"
export const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY

// Debug tokens are development-only. Reading the env var only in DEV lets the
// minifier drop it from production builds.
export const appCheckDebugToken = import.meta.env.DEV
  ? import.meta.env.VITE_APPCHECK_DEBUG_TOKEN
  : undefined
