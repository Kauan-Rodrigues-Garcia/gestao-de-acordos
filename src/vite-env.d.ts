/// <reference types="vite/client" />

// Global constants defined at build time
declare const __ROUTE_MESSAGING_ENABLED__: boolean;
declare const __APP_VERSION__: string;
/** Build identificável no Sentry: commit curto, ou o timestamp como reserva. */
declare const __APP_RELEASE__: string;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_TENANT_SLUG?: string;
  readonly VITE_SITE_URL?: string;
  readonly VITE_AUTH_REDIRECT_URL?: string;
  /** Endereço do app do celular. Padrão: https://app.gestaodeacordos.com.br */
  readonly VITE_APP_URL?: string;
  /** `desligado` tira o app do celular deste build (link único, 14/12/2026). Sem ela, o app existe. */
  readonly VITE_APP_CELULAR?: string;
  readonly VITE_SENTRY_DSN?: string;
  /** Chave da YouTube Data API v3 (busca do Som ambiente). Restrinja por referenciador. */
  readonly VITE_YOUTUBE_API_KEY?: string;
  /** Endereço do Studio do Supabase self-hosted (link do SQL Editor no Admin). Sem ela, usa o painel do Cloud. */
  readonly VITE_SUPABASE_STUDIO_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
