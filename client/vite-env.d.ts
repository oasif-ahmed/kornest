/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HIDE_MEETINGS?: string;
  readonly VITE_AGORA_APP_ID?: string;
  readonly VITE_PUBLIC_BUILDER_KEY?: string;
  readonly VITE_HIDDEN_NAV_ROUTES?: string;
  readonly VITE_HIDE_IN_DEV?: string;
  readonly VITE_IGNORE_PLATFORM_NAV?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
