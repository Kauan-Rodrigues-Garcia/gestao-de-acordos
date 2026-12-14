import { Landmark, QrCode, CreditCard } from 'lucide-react';

export interface SetorAgendamento {
  id: string;
  nome: string;
  totalAgendado: number;
  totalRecebido: number;
  totalNaoPago: number;
  /**
   * Agendado do mês que ainda não virou pago nem não pago.
   *
   * Era `totalPendente`, com o card rotulado "Pendente". Mesmo cálculo, nome
   * honesto: o número responde "quanto do agendado ainda está de pé", e é o
   * mesmo que o KPI "Agendado restante" do topo do painel mostra.
   */
  totalRestante: number;
  qtdRestante: number;
  totalAcordos: number;
  porTipo: Record<string, { agendado: number; recebido: number; qtd: number }>;
  perc: number;
}

export interface MesAnteriorData {
  valorAgendado: number;
  valorRecebido: number;
  totalAcordos: number;
}

export const TIPO_ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  boleto:            Landmark,
  pix:               QrCode,
  pix_automatico:    QrCode,
  cartao:            CreditCard,
  cartao_recorrente: CreditCard,
};

export const TIPO_CORES: Record<string, string> = {
  boleto:            '#6366f1',
  pix:               '#22c55e',
  pix_automatico:    '#10b981',
  cartao:            '#f59e0b',
  cartao_recorrente: '#f97316',
};

export const EVOL_AGENDADO = '#6366f1';
export const EVOL_RECEBIDO = '#22c55e';

export const TIPO_LABELS_DISPLAY: Record<string, string> = {
  boleto:            'Boleto / PIX',
  pix:               'Pix',
  pix_automatico:    'Pix Automático',
  cartao:            'Cartão',
  cartao_recorrente: 'Cartão Recorrente',
};

export const PIE_COLORS = [
  '#6366f1', '#22c55e', '#f59e0b', '#ec4899', '#14b8a6',
];

// ── Formas de pagamento do relatório analítico ───────────────────────────────
// Os mapas acima são indexados pelo `tipo` do ACORDO (boleto, pix, cartao…).
// O analítico traz outro vocabulário (`forma_detalhe`, o rótulo real do ERP) e
// ele agora mora em `@/lib/formasPagamento`: a aba Analítico desenha as mesmas
// formas, e duas telas escolhendo cores por conta própria é como o mesmo "Pix"
// aparecia em dois verdes. Reexportado para não mudar quem já importava daqui.
export { corDaForma, iconeDaForma, rotuloDaForma } from '@/lib/formasPagamento';

/**
 * Um acordo EXTRA, com os campos que a seção de extras de fato pede.
 *
 * Não é o `Acordo` inteiro de propósito: a consulta em `useSetoresExtras` faz
 * um `select` explícito de oito colunas, e tipar pelo `Acordo` completo diria
 * que existem campos que a linha não traz — o que é pior que não tipar, porque
 * mente com a confiança do compilador.
 *
 * Se a consulta ganhar coluna, é aqui que a coluna entra.
 */
export interface AcordoExtra {
  id:            string;
  valor:         number | null;
  status:        string | null;
  tipo:          string | null;
  setor_id:      string | null;
  operador_id:   string | null;
  tipo_vinculo:  string | null;
  vencimento:    string | null;
}
