/**
 * BuracoNegroConfig — Configurações › Eventos › Encerramento do ano (18/12/2026).
 *
 * Temporário. Três botões, para todo mundo ao mesmo tempo:
 *   Ativar    o buraco negro surge no alto da tela e fica parado
 *   Iniciar   a música começa; no drop o sistema é sugado; créditos
 *   Desligar  volta tudo ao normal (também no botão do canto da tela)
 *
 * Quem decide é o banco (`fn_buraco_negro_comandar` só aceita super_admin).
 * O estado vem do mesmo lugar que a cena usa (`BuracoNegro/estado.ts`).
 */
import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Loader2, Orbit, Play, Power } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { comandar, lerPlacar, relogio, useBuracoNegro, type Acao, type Placar } from '@/components/BuracoNegro/estado';
import { CREDITOS_S, CREDITOS_T, SUGA_T, formatar, momento, type Fase } from '@/components/BuracoNegro/tempo';

const ROTULO: Record<Fase, string> = {
  nada: 'Desligado',
  surge: 'Surgindo',
  parado: 'Ativado: o buraco está na tela, esperando o Iniciar',
  musica: 'Iniciado: a música está subindo',
  suga: 'O sistema está sendo sugado',
  escuro: 'Do outro lado do buraco',
  creditos: 'Créditos passando',
  cartao: 'Boas férias (o cartão fica até desligar)',
  some: 'Desligando',
  acende: 'A luz está voltando',
};

export default function BuracoNegroConfig() {
  const { estado, ensaio } = useBuracoNegro();
  const [, setTique] = useState(0);
  const [indo, setIndo] = useState<Acao | null>(null);
  const [confirma, setConfirma] = useState<Acao | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setTique((n) => n + 1), 500);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!confirma) return;
    const t = window.setTimeout(() => setConfirma(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirma]);

  const m = momento(relogio(ensaio)(), estado);
  const ligado = m.fase !== 'nada' && m.fase !== 'acende' && m.fase !== 'some';
  const iniciado = ligado && m.t >= 0;

  // O placar do vídeo: quantos dos que estão online já baixaram (a fila anda
  // sozinha depois do Ativar; quando chega em todos, é só Iniciar).
  const [placar, setPlacar] = useState<Placar | null>(null);
  const esperando = ligado && !iniciado;
  useEffect(() => {
    if (!esperando) { setPlacar(null); return; }
    let vivo = true;
    const ler = () => { void lerPlacar().then((p) => { if (vivo) setPlacar(p); }); };
    ler();
    const t = window.setInterval(ler, 5000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [esperando]);
  const faltam = placar ? Math.max(0, placar.online - placar.prontos) : null;
  const pct = placar && placar.online > 0 ? Math.min(100, Math.round((placar.prontos / placar.online) * 100)) : 0;

  const fazer = (acao: Acao) => {
    if (confirma !== acao) { setConfirma(acao); return; }
    setConfirma(null);
    setIndo(acao);
    comandar(acao)
      .then(() => toast.success(acao === 'ativar' ? 'Buraco negro ativado para todos.' : acao === 'iniciar' ? 'Iniciado: a música começou.' : 'Desligado para todos.'))
      .catch((e: Error) => toast.error(e.message.replace(/^[A-Z_]+: /, '')))
      .finally(() => setIndo(null));
  };

  const tempo = iniciado
    ? m.t < CREDITOS_T
      ? m.t < SUGA_T ? `drop em ${formatar(SUGA_T - m.t)}` : 'engolindo'
      : m.d < CREDITOS_S ? `créditos acabam em ${formatar(CREDITOS_S - m.d)}` : `cartão na tela há ${formatar(m.d - CREDITOS_S)}`
    : ligado ? `ativado há ${formatar(m.a)}` : '';

  const botao = (acao: Acao, rotulo: string, icone: React.ReactNode, pode: boolean, variante: 'default' | 'destructive' = 'default') => (
    <Button
      size="sm"
      variant={confirma === acao ? 'destructive' : variante}
      disabled={!pode || indo !== null}
      onClick={() => fazer(acao)}
      className="gap-1.5"
    >
      {indo === acao ? <Loader2 className="h-4 w-4 animate-spin" /> : icone}
      {confirma === acao ? 'Confirmar para todos?' : rotulo}
    </Button>
  );

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Orbit className="h-4 w-4 text-primary" /> Encerramento do ano: buraco negro e créditos
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Vale para todo mundo, em todas as empresas, no Modo TV e na TV da parede, na mesma hora.
          <strong className="text-foreground"> Ativar</strong> faz o buraco surgir no alto da tela.
          <strong className="text-foreground"> Iniciar</strong> começa a música; ~29 s depois, no drop, o sistema é sugado
          e os créditos sobem (2:24), terminando em «Boas férias», que fica na tela.
          <strong className="text-foreground"> Desligar</strong> (aqui ou no botão do cantinho da tela) volta tudo ao normal.
        </p>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
          <span className={ligado ? 'h-2 w-2 rounded-full bg-amber-500' : 'h-2 w-2 rounded-full bg-muted-foreground/40'} />
          <span className="font-medium text-foreground">{ROTULO[m.fase]}</span>
          {tempo && <span className="text-muted-foreground">· {tempo}</span>}
          {ensaio && <span className="ml-auto text-xs text-amber-600">ensaio neste navegador (não vale para os outros)</span>}
        </div>

        {esperando && (
          <div className="space-y-2 rounded-lg border border-border px-3 py-2 text-sm">
            {placar === null ? (
              <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Contando quem já baixou o vídeo dos créditos…</p>
            ) : faltam === 0 ? (
              <p className="flex items-center gap-2 font-medium text-emerald-600"><CheckCircle2 className="h-4 w-4" /> Todo mundo online já baixou o vídeo ({placar.prontos} de {placar.online}). Pode iniciar.</p>
            ) : (
              <p className="flex items-center gap-2 text-foreground">
                <Download className="h-4 w-4 text-primary" />
                Vídeo dos créditos: <strong>{placar.prontos}</strong> de {placar.online} online já baixaram · faltam {faltam}
              </p>
            )}
            {placar && (
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className={faltam === 0 ? 'h-full bg-emerald-500 transition-all' : 'h-full bg-primary transition-all'} style={{ width: `${pct}%` }} />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Baixa em fila, um grupo a cada 20 s (uns 3 a 4 minutos para todos). Quem ainda não tiver baixado
              no Iniciar vê os créditos desenhados ao vivo, sem o vídeo.
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {botao('ativar', 'Ativar', <Orbit className="h-4 w-4" />, !ligado)}
          {botao('iniciar', 'Iniciar', <Play className="h-4 w-4" />, !iniciado)}
          {botao('desligar', 'Desligar', <Power className="h-4 w-4" />, ligado, 'destructive')}
        </div>
        <p className="text-xs text-muted-foreground">Cada botão pede um segundo clique para confirmar.</p>
      </CardContent>
    </Card>
  );
}
