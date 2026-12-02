/**
 * O canal entre o sol solto (`SolDaSaudacao.tsx`) e a praia do card do recorte
 * (`PraiaDoRecorte.tsx`): moram em lugares diferentes da tela e não se
 * conhecem (o mesmo jeito de `cesta/boneco.ts`). A praia se registra aqui
 * enquanto está na tela; o sol pergunta onde fica o mar e, quando mergulha,
 * pede o entardecer.
 */

export interface MarNaTela {
  /** De onde a onde vai o mar, na tela. */
  esq: number;
  dir: number;
  /** A linha da água (o nível do mar), na tela. */
  linha: number;
}

export interface PraiaNoCanal {
  /** Onde está o mar agora; `null` se a praia não está visível. */
  mar(): MarNaTela | null;
  /** O sol entrou no mar em `x` (tela): a praia entardece. `null`: volta o dia. */
  entardecer(x: number | null): void;
  /** O sol solto está em `x, y` (tela): as sombras da areia seguem. `null`: voltam ao normal. */
  luz(sol: { x: number; y: number } | null): void;
}

let atual: PraiaNoCanal | null = null;

export function registrarPraia(p: PraiaNoCanal): () => void {
  atual = p;
  return () => { if (atual === p) atual = null; };
}

export const praiaDaVirada = (): PraiaNoCanal | null => atual;
