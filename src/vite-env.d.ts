/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Optional: URL of the deployed "Ask my genome" worker (see chat-worker/README.md).
  // Unset → the `ask` command answers locally from the portfolio data.
  readonly VITE_GENOME_CHAT_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
