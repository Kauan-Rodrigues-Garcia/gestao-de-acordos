/**
 * O banco novo (servidor da empresa), visto pelo link antigo.
 *
 * Durante a virada o banco antigo fica só leitura: a curtida do comunicado não
 * cabe nele. Ela vai direto para o banco novo, pelo link novo, com a chave
 * pública (anon) do banco novo — a mesma que o site novo já entrega a qualquer
 * navegador. Quem pode o quê continua decidido no banco (as funções
 * `fn_despedida_*`, sem acesso direto às tabelas).
 */
export const ANON_DO_BANCO_NOVO =
  'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJzdXBhYmFzZSIsImlhdCI6MTc5NjkzMzE2MCwiZXhwIjo0OTUyNjA2NzYwLCJyb2xlIjoiYW5vbiJ9.s2P4sHsTeRubObel-2b74ZTXEghjeoi9pYav81oF88w';
