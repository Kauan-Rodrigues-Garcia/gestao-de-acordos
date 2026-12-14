/**
 * Trava da Cantina (14/12/2026).
 *
 * A aba de PEDIR entra na main, mas só aparece para a operação quando o Cleber
 * liberar — depois que a própria cantina configurar o cardápio pelo painel.
 * Enquanto `CANTINA_LIBERADA` for `false`, só o super_admin vê a aba «Cantina»
 * e consegue pedir (para testar). O Painel e a Configuração da cantina não
 * passam por esta trava: a cantina precisa deles justamente para se preparar.
 *
 * O banco tem a mesma regra (migration 20261214190000): `fn_cantina_liberada()`
 * e o gatilho `cantina_pedidos_trava_liberacao`. Para liberar, os DOIS lados
 * mudam juntos: este valor vira `true` e `fn_cantina_liberada()` passa a
 * devolver `TRUE` (mesmo molde do Banco de Horas, `lib/bancoHoras/liberacao.ts`).
 */
export const CANTINA_LIBERADA = false;

/** Esta pessoa passa pela trava da aba de pedir? (A chave `ver_cantina` é conferida à parte.) */
export function passaTravaCantina(cargo: string | null | undefined): boolean {
  return CANTINA_LIBERADA || cargo === 'super_admin';
}
