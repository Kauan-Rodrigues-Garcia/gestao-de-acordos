/** NovaBatalha.tsx — o líder monta a batalha: o mar, a regra, os prêmios e quem joga. */
import { useEffect, useState } from 'react';
import { Loader2, Minus, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { NOME_DO_TESOURO, NOMES_DOS_BARCOS } from '../arte/navios';
import { IconeBarco } from '../PalcoBatalha';
import { casasDaFrota, CHANCES, frotaParaChance, lerValor, REGRAS, TABULEIROS } from '../regras';
import { criarBatalha, listarCandidatos } from '../servico';
import type { BombaEfeito, CandidatoBatalha, PremioModo, RegraTiro, ValorModo } from '../tipos';
import { SeletorPessoas } from './SeletorPessoas';

interface PremioNovo { chave: number; nivel: number; nome: string; quantidade: string }
let ultimaChave = 0;
const premioVazio = (nivel: number): PremioNovo => ({ chave: ++ultimaChave, nivel, nome: '', quantidade: '' });
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const MUITO_BARCO = 'Não cabe: tem mais barco e bomba do que quadradinho. Diminua a frota ou aumente o tabuleiro.';

function Opcao({ ativa, aoEscolher, nome, texto }: { ativa: boolean; aoEscolher: () => void; nome: string; texto: string }) {
  return (
    <button type="button" aria-pressed={ativa} onClick={aoEscolher}
      className={`rounded-xl border p-3 text-left transition-colors ${ativa ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-accent'}`}>
      <div className="text-sm font-medium">{nome}</div><div className="text-xs text-muted-foreground">{texto}</div>
    </button>
  );
}

function Contador({ valor, rotulo, maximo, aoMudar }: { valor: number; rotulo: string; maximo: number; aoMudar: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      <Button type="button" size="icon" variant="outline" className="h-8 w-8" aria-label={`Menos ${rotulo}`} disabled={valor <= 0} onClick={() => aoMudar(valor - 1)}><Minus className="h-3.5 w-3.5" /></Button>
      <Input className="h-8 w-12 px-1 text-center font-semibold tabular-nums" inputMode="numeric" aria-label={`Quantidade: ${rotulo}`} value={valor}
        onFocus={e => e.target.select()} onChange={e => aoMudar(Math.min(maximo, Number(e.target.value.replace(/\D/g, '').slice(0, 3))))} />
      <Button type="button" size="icon" variant="outline" className="h-8 w-8" aria-label={`Mais ${rotulo}`} disabled={valor >= maximo} onClick={() => aoMudar(valor + 1)}><Plus className="h-3.5 w-3.5" /></Button>
    </div>
  );
}

export function NovaBatalha({ painelId, semTv, aoCriar }: { painelId: string; semTv: string | null; aoCriar: () => void }) {
  const [nome, setNome] = useState('Batalha Naval');
  const [tabuleiro, setTabuleiro] = useState<typeof TABULEIROS[number]>(TABULEIROS[1]);
  const [frota, setFrota] = useState<number[]>([...TABULEIROS[1].frota]);
  const [bombas, setBombas] = useState<number>(TABULEIROS[1].bombas);
  const [efeito, setEfeito] = useState<BombaEfeito>('vez');
  const [regra, setRegra] = useState<RegraTiro>('ate_afundar');
  const [premioModo, setPremioModo] = useState<PremioModo>('manual');
  const [premios, setPremios] = useState<PremioNovo[]>(() => [1, 2, 3, 4].map(premioVazio));
  const [valor, setValor] = useState('');
  const [valorModo, setValorModo] = useState<ValorModo>('acumulado');
  const [desde, setDesde] = useState(hoje);
  const [som, setSom] = useState(true);
  const [tesouro, setTesouro] = useState(true);
  const [premioMaior, setPremioMaior] = useState('');
  const [soNaTv, setSoNaTv] = useState(false);
  const [candidatos, setCandidatos] = useState<CandidatoBatalha[] | null>(null);
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set());
  const [criando, setCriando] = useState(false);

  useEffect(() => {
    listarCandidatos(painelId).then(setCandidatos, e => { setCandidatos([]); toast.error(e instanceof Error ? e.message : 'Não deu para listar as pessoas.'); });
  }, [painelId]);

  // Os mesmos limites do banco (`fn_batalha_criar`).
  const total = tabuleiro.linhas * tabuleiro.colunas, casas = casasDaFrota(frota) + Number(tesouro);
  const cheio = casas + bombas > total;
  const chance = Math.round((casas / total) * 100);
  const comPremio = premios.filter(p => p.nome.trim());
  const falta = !casas ? 'Coloque pelo menos um barco.'
    : cheio ? MUITO_BARCO
      : premioModo === 'sorteio' && !comPremio.length ? 'No sorteio, cadastre pelo menos um prêmio.'
        : !escolhidos.size ? 'Escolha quem vai participar.'
          : valor.trim() && !lerValor(valor) ? 'Confira o valor mínimo.' : null;

  const criar = async () => {
    setCriando(true);
    try {
      await criarBatalha(painelId, {
        nome: nome.trim() || 'Batalha Naval', linhas: tabuleiro.linhas, colunas: tabuleiro.colunas, frota, bombas, bomba_efeito: efeito,
        regra_tiro: regra, premio_modo: premioModo, valor_minimo: lerValor(valor), valor_modo: valorModo, valor_desde: desde || hoje(), som_na_tv: som,
        especial: tesouro, premio_especial: tesouro ? premioMaior.trim() || null : null, so_na_tv: soNaTv,
        premios: premioModo === 'sorteio' ? comPremio.map(p => ({ nivel: p.nivel, nome: p.nome.trim(), quantidade: Number(p.quantidade) || null })) : [],
      }, [...escolhidos]);
      toast.success('Batalha aberta! A frota já está escondida.');
      aoCriar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não deu para abrir a batalha.');
    } finally {
      setCriando(false);
    }
  };

  const mudarPremio = (k: number, m: Partial<PremioNovo>) => setPremios(ps => ps.map(p => (p.chave === k ? { ...p, ...m } : p)));

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_420px]">
      <div className="space-y-5">
        <section className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1 space-y-1.5"><Label htmlFor="naval-nome">Nome da batalha</Label><Input id="naval-nome" value={nome} maxLength={40} onChange={e => setNome(e.target.value)} /></div>
            <label className="flex h-9 items-center gap-2 text-sm"><Switch checked={som} onCheckedChange={setSom} />Som na TV</label>
          </div>
          <h3 className="font-semibold">O mar</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            {TABULEIROS.map(t => (
              <Opcao key={t.id} ativa={t.id === tabuleiro.id} nome={t.nome} texto={`${t.colunas} × ${t.linhas}, ${t.colunas * t.linhas} quadradinhos`}
                aoEscolher={() => { setTabuleiro(t); setFrota([...t.frota]); setBombas(t.bombas); }} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">Chance de acertar:</span>
            {[null, ...CHANCES].map(c => {
              const pronta = c ? frotaParaChance(tabuleiro, c, tesouro) : tabuleiro.frota, ativa = pronta.every((q, i) => q === frota[i]);
              return (
                <Button key={c ?? 0} type="button" size="sm" variant={ativa ? 'default' : 'outline'} aria-pressed={ativa} onClick={() => setFrota([...pronta])}>
                  {c ? `${c * 100}%` : 'Difícil'}
                </Button>
              );
            })}
            <span className="text-xs text-muted-foreground">Ou escolha a quantidade de cada barco.</span>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-x-6 gap-y-2">
            {frota.map((q, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="flex w-28 shrink-0 justify-center"><IconeBarco tamanho={i + 1} largura={[30, 56, 82, 106][i]} /></span>
                <span className="flex-1 text-sm">{NOMES_DOS_BARCOS[i]}<span className="block text-xs text-muted-foreground">{i + 1} {i ? 'lugares' : 'lugar'}</span></span>
                <Contador valor={q} rotulo={NOMES_DOS_BARCOS[i]} maximo={total} aoMudar={n => setFrota(f => f.map((x, j) => (j === i ? n : x)))} />
              </div>
            ))}
            <div className="flex items-center gap-3">
              <span className="flex w-28 shrink-0 justify-center"><IconeBarco tamanho={0} largura={34} /></span>
              <span className="flex-1 text-sm">Bombas<span className="block text-xs text-muted-foreground">pode ser zero</span></span>
              <Contador valor={bombas} rotulo="bombas" maximo={30} aoMudar={setBombas} />
            </div>
            <label className="flex cursor-pointer items-center gap-3">
              <span className="flex w-28 shrink-0 justify-center"><IconeBarco tamanho={1} especial largura={38} /></span>
              <span className="flex-1 text-sm">{NOME_DO_TESOURO}<span className="block text-xs text-muted-foreground">1 lugar, só um no mar, vale o prêmio maior</span></span>
              <Switch checked={tesouro} onCheckedChange={setTesouro} aria-label={NOME_DO_TESOURO} />
            </label>
          </div>
          <p className={`text-sm ${cheio ? 'text-destructive' : 'text-muted-foreground'}`}>
            {cheio ? MUITO_BARCO : (
              <>
                Chance de acertar um barco no primeiro tiro: <b className="text-foreground">{chance}%</b>.
                {bombas > 0 && <> De cair em bomba: <b className="text-foreground">{Math.round((bombas / total) * 100)}%</b>.</>}
              </>
            )}
          </p>
          {bombas > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              <Opcao ativa={efeito === 'vez'} aoEscolher={() => setEfeito('vez')} nome="Bomba leve" texto="Só perde a vez. O que já acertou continua valendo." />
              <Opcao ativa={efeito === 'acertos'} aoEscolher={() => setEfeito('acertos')} nome="Bomba pesada" texto="Perde a vez e os acertos dela." />
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">Onde se joga</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Opcao ativa={!soNaTv} aoEscolher={() => setSoNaTv(false)} nome="No gestão e na TV" texto="Cada um acompanha, marca bandeirinha e atira pelo próprio gestão." />
            <Opcao ativa={soNaTv} aoEscolher={() => setSoNaTv(true)} nome="Só na TV" texto="Quem está na vez atira pelo mouse da TV. O gestão só avisa a pessoa quando chega a vez dela." />
          </div>
          {soNaTv && semTv && <p className="text-sm text-destructive">Nenhuma TV deste painel está ligada. Ligue uma antes de começar, senão ninguém consegue jogar.</p>}
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">Cada chance vale</h3>
          <div className="grid gap-2 sm:grid-cols-3">{REGRAS.map(r => <Opcao key={r.id} ativa={r.id === regra} aoEscolher={() => setRegra(r.id)} nome={r.nome} texto={r.texto} />)}</div>
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">Prêmio</h3>
          {tesouro && (
            <div className="flex items-center gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3">
              <IconeBarco tamanho={1} especial largura={58} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor="naval-maior">Prêmio maior, de quem achar o tesouro</Label>
                <Input id="naval-maior" maxLength={80} placeholder="Ex.: air fryer" value={premioMaior} onChange={e => setPremioMaior(e.target.value)} />
                <p className="text-xs text-muted-foreground">Quem acha ganha na hora, e a vez acaba ali. Em branco, a TV manda falar com a liderança.</p>
              </div>
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <Opcao ativa={premioModo === 'manual'} aoEscolher={() => setPremioModo('manual')} nome="Escolhe com a liderança" texto="A TV avisa que ganhou e você anota o que a pessoa escolheu." />
            <Opcao ativa={premioModo === 'sorteio'} aoEscolher={() => setPremioModo('sorteio')} nome="Sorteado na hora" texto="Quanto mais acertos na mesma chance, melhor o nível do prêmio." />
          </div>
          {premioModo === 'sorteio' && (
            <div className="space-y-3">
              {[1, 2, 3, 4].map(n => (
                <div key={n} className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm">
                    <b>{n === 1 ? '1 acerto' : n === 4 ? '4 acertos ou mais' : `${n} acertos`}</b>
                    <Button type="button" size="sm" variant="ghost" className="h-7 px-2" onClick={() => setPremios(ps => [...ps, premioVazio(n)])}><Plus className="mr-1 h-3.5 w-3.5" />Prêmio</Button>
                  </div>
                  {premios.filter(p => p.nivel === n).map(p => (
                    <div key={p.chave} className="flex gap-2">
                      <Input className="h-9" maxLength={60} placeholder="Ex.: caixa de bombom" aria-label={`Prêmio de ${n} ${n === 1 ? 'acerto' : 'acertos'}`} value={p.nome} onChange={e => mudarPremio(p.chave, { nome: e.target.value })} />
                      <Input className="h-9 w-32" inputMode="numeric" placeholder="Sem limite" aria-label="Quantidade" value={p.quantidade} onChange={e => mudarPremio(p.chave, { quantidade: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
                      <Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Tirar este prêmio" onClick={() => setPremios(ps => ps.filter(x => x.chave !== p.chave))}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Nível sem prêmio, ou com o prêmio esgotado, cai para o nível de baixo.</p>
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">Recebimento que dá direito a uma chance <span className="font-normal text-muted-foreground">(opcional)</span></h3>
          <p className="text-sm text-muted-foreground">Você sempre dá a chance na mão. Com um valor aqui, o sistema recomenda quem já bateu, pelo Analítico importado.</p>
          <div className="flex flex-wrap gap-3">
            <div className="space-y-1.5"><Label htmlFor="naval-valor">Valor mínimo (R$)</Label><Input id="naval-valor" className="w-36" inputMode="decimal" placeholder="Ex.: 500" value={valor} onChange={e => setValor(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="naval-desde">Contando desde</Label><Input id="naval-desde" type="date" className="w-40" value={desde} max={hoje()} onChange={e => setDesde(e.target.value)} /></div>
          </div>
          {valor.trim() && (
            <div className="grid gap-2 sm:grid-cols-2">
              <Opcao ativa={valorModo === 'acumulado'} aoEscolher={() => setValorModo('acumulado')} nome="Somando" texto="Cada vez que a soma completa esse valor, uma chance." />
              <Opcao ativa={valorModo === 'pagamento'} aoEscolher={() => setValorModo('pagamento')} nome="Por pagamento" texto="Cada pagamento desse valor para cima, uma chance." />
            </div>
          )}
        </section>
      </div>

      <div className="space-y-4 xl:sticky xl:top-4">
        <section className="space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">Quem participa <span className="font-normal text-muted-foreground">({escolhidos.size})</span></h3>
          {candidatos ? <SeletorPessoas candidatos={candidatos} escolhidos={escolhidos} aoMudar={setEscolhidos} />
            : <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando as pessoas…</p>}
        </section>
        <Button size="lg" className="w-full" disabled={!!falta || criando} onClick={() => void criar()}>
          {criando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Abrir a batalha
        </Button>
        {falta && <p className="text-center text-sm text-muted-foreground">{falta}</p>}
      </div>
    </div>
  );
}
