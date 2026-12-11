type ComSetor = { setor: string | null } | null | undefined;

/** Os setores distintos da dupla, na ordem das pessoas. */
function setoresDe(pessoas: readonly ComSetor[]): string[] {
  const setores: string[] = [];
  for (const p of pessoas) {
    const s = p?.setor?.trim();
    if (s && !setores.includes(s)) setores.push(s);
  }
  return setores;
}

/**
 * O setor de uma dupla da roda / da montanha, para escrever na foto, no
 * letreiro e no livro.
 *
 * Desde 11/12/2026 a roda junta qualquer setor (migration 20261211120000):
 * Play 1 pode girar com Play 2. Então a dupla pode ter dois setores.
 *
 *   • mesmo setor → o setor («Play 2»), igual era antes;
 *   • setores diferentes → os dois («Play 1 & Play 2»);
 *   • um sem setor → o do outro; os dois sem → null.
 *
 * Para as duplas antigas (sempre do mesmo setor) o resultado é exatamente o
 * de antes (`a.setor ?? b.setor`): nenhuma foto já tirada muda de texto.
 */
export function setorDaDupla(...pessoas: readonly ComSetor[]): string | null {
  const setores = setoresDe(pessoas);
  return setores.length ? setores.join(' & ') : null;
}

/** A dupla é de setores diferentes? */
export function setoresMisturados(...pessoas: readonly ComSetor[]): boolean {
  return setoresDe(pessoas).length > 1;
}
