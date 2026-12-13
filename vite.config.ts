import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  plugins: [
    react({
      babel: { plugins: ["babel-plugin-react-compiler"] },
    }),
    tailwindcss(),
  ],
  base: "/",
  preview: {
    allowedHosts: true,
  },
  build: {
    target: "es2022",
    cssCodeSplit: true,
  },
})
