/**
 * drive.ts — a Retrospectiva 2026 pelo player do Google Drive (18/12/2026, a
 * pedido do Kauan). Com o endereço preenchido, ninguém baixa o vídeo antes: no
 * lançamento abre o player do Drive. Nulo = volta o vídeo carregado antes em
 * cada computador (`cargaDoVideo.ts`).
 *
 * O id vem do segredo VITE_RETROSPECTIVA_DRIVE_ID do GitHub, e não daqui: o
 * repositório é público, e o vídeo mostra números da empresa.
 */
const ID_DO_DRIVE: string | null = import.meta.env.VITE_RETROSPECTIVA_DRIVE_ID || null;

export const VIDEO_DO_DRIVE: string | null = ID_DO_DRIVE && `https://drive.google.com/file/d/${ID_DO_DRIVE}/preview`;

/** O player do Drive não conta que acabou: «Já assisti» aparece depois da duração do vídeo. */
export const DURACAO_MS = 200_000;
