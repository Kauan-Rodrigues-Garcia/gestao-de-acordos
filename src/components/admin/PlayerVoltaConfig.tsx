/** PlayerVoltaConfig — Configurações › Eventos e gincanas › «O player vai voltar» (só super_admin). */
import { PainelPlayerVolta } from '@/components/PlayerVolta/PainelPlayerVolta';
import { apagarTeste, devolver, enviar, lerPainel, liberar } from '@/components/PlayerVolta/banco';

const FONTE = { ler: lerPainel, liberar, devolver, testar: enviar, apagarTeste };

export default function PlayerVoltaConfig() {
  return <PainelPlayerVolta fonte={FONTE} />;
}
