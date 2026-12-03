/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
  readonly VITE_DELIVERY_AREA?: string
  readonly VITE_DPO_CONTACT?: string
  readonly VITE_MAP_TILE_URL?: string
  readonly VITE_MAP_TILE_ATTRIBUTION?: string
  readonly VITE_STATION_PHONE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
