/**
 * src/hooks/useAuth.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Contexto de autenticação e perfil do usuário.
 *
 * ## API pública (`useAuth()`)
 *
 * | Campo           | Tipo                  | Descrição                                      |
 * |-----------------|-----------------------|------------------------------------------------|
 * | `user`          | `User \| null`        | Usuário Supabase autenticado                   |
 * | `session`       | `Session \| null`     | Sessão ativa                                   |
 * | `perfil`        | `Perfil \| null`      | Perfil do usuário (nome, cargo, setor…)        |
 * | `empresa`       | `Empresa \| null`     | Empresa vinculada ao perfil                    |
 * | `loading`       | `boolean`             | True durante restauração da sessão inicial     |
 * | `perfilLoading` | `boolean`             | True enquanto `fetchPerfil` está em execução   |
 * | `authError`     | `string \| null`      | Mensagem de erro de autenticação               |
 * | `signIn()`      | `(id, pwd) => Promise`| Login por e-mail ou nome de usuário            |
 * | `signOut()`     | `() => Promise`       | Logout e limpeza de estado                     |
 * | `refreshPerfil`| `() => Promise`       | Força re-fetch do perfil (ex: após edição)     |
 *
 * ## Resiliência a race condition
 * O `fetchPerfil` usa **backoff exponencial com 7 tentativas** (500 ms → 8 s)
 * para tolerar o atraso do trigger do banco ao criar o perfil após o signup.
 *
 * ## Multi-tenant
 * Valida que o `slug` da empresa do usuário corresponde ao tenant configurado
 * em `VITE_TENANT_SLUG`. Usuários de outra empresa são bloqueados no login.
 *
 * @example
 * ```tsx
 * function MinhaPage() {
 *   const { perfil, signOut } = useAuth();
 *   if (!perfil) return null;
 *   return <p>Olá, {perfil.nome}! <button onClick={signOut}>Sair</button></p>;
 * }
 * ```
 */
import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, Perfil, Empresa } from '@/lib/supabase';
import { getConfiguredTenantSlug, siteAceitaEmpresa } from '@/lib/tenant';
import { pareceEmailEntregavel } from '@/lib/identificadorLogin';
import { getImpersonacaoAtiva, sairImpersonacao } from '@/services/impersonacao.service';
import { esquecerAparelhoAoSair } from '@/lib/mobile/push';
import { identificarUsuario, limparUsuario } from '@/lib/observabilidade';
import { esquecerInstantaneos } from '@/lib/cacheInstantaneo';
import { registrarLog, registrarLoginRecusado } from '@/services/logs.service';
import { iguaisProfundo } from '@/lib/dadosVivos';
import { limparCacheCurto } from '@/lib/cacheCurto';
import { buscarEquipeMembros } from '@/services/equipes/equipeMembros';
import { definirRegraDaSessao, ehRegraDoSetor } from '@/lib/regraDoSetor';
import { produtoDaEmpresa } from '@/lib/produto';
import { atrasoDaTentativa } from '@/lib/atrasoDaTentativa';

/**
 * De quanto em quanto tempo a volta à aba pode reler o perfil da MESMA pessoa.
 *
 * O supabase-js reemite `SIGNED_IN` toda vez que a aba volta ao foco (ver
 * `useEmpresa.foco.test.tsx`). Cada emissão relia o perfil e trocava o objeto
 * `perfil`/`empresa` por um novo, igual ao anterior — e todo hook que depende
 * deles recarregava: o Dashboard refazia composição, metas e acordos a cada
 * alt-tab. Em 17/09/2026 eram 10,5 mil leituras de perfil por dia para ~150
 * pessoas, e o resto da cascata em cima.
 *
 * Cinco minutos ainda pegam um cargo trocado sem F5; o `refreshPerfil` segue
 * disponível para quem precisa na hora.
 */
const RELEITURA_PERFIL_NO_FOCO_MS = 5 * 60 * 1000;

/** Identidade estável para «não lidero nada» — evita render à toa. */
const SEM_EQUIPES: string[] = [];

interface AuthContextType {
  user: User | null;
  session: Session | null;
  perfil: Perfil | null;
  /**
   * As equipes que a pessoa lidera (`equipe_membros`, papel `lider`). O líder mora ali, e não
   * em `perfis.equipe_id` — leia a equipe de alguém por `useEquipesDoPerfil`,
   * nunca pelo cadastro sozinho. Ver `equipesDoPerfil`.
   */
  equipesLideradas: string[];
  empresa: Empresa | null;
  loading: boolean;
  perfilLoading: boolean;
  authError: string | null;
  signIn: (identifier: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshPerfil: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]               = useState<User | null>(null);
  const [session, setSession]         = useState<Session | null>(null);
  const [perfil, setPerfil]           = useState<Perfil | null>(null);
  const [equipesLideradas, setEquipesLideradas] = useState<string[]>(SEM_EQUIPES);
  const [empresa, setEmpresa]         = useState<Empresa | null>(null);
  const [loading, setLoading]         = useState(true);
  const [perfilLoading, setPerfilLoading] = useState(false);
  const [authError, setAuthError]     = useState<string | null>(null);
  const isSigningIn                   = useRef(false);
  const isManualSignOut               = useRef(false);
  /** Quem teve o perfil lido por último, e quando. */
  const ultimaLeituraPerfil           = useRef<{ usuarioId: string; em: number } | null>(null);

  /*
   * Perfil e empresa só trocam de OBJETO quando trocam de conteúdo. Eles são
   * dependência de dezenas de hooks; um objeto novo igual ao velho recarrega
   * todos eles sem que nada tenha mudado.
   */
  function aplicarPerfil(proximo: Perfil | null) {
    setPerfil(atual => (atual && proximo && iguaisProfundo(atual, proximo) ? atual : proximo));
  }
  function aplicarEmpresa(proxima: Empresa | null) {
    setEmpresa(atual => (atual && proxima && iguaisProfundo(atual, proxima) ? atual : proxima));
  }
  function aplicarSessao(proxima: Session | null) {
    setSession(atual => (atual && proxima && atual.access_token === proxima.access_token ? atual : proxima));
    const proximoUser = proxima?.user ?? null;
    setUser(atual => (atual && proximoUser && iguaisProfundo(atual, proximoUser) ? atual : proximoUser));
  }

  /**
   * signOut() com rede de segurança: alguns builds do supabase-js abortam a
   * limpeza do localStorage quando o POST /auth/v1/logout responde erro
   * (ex: 403 — sessão já revogada no servidor). Sem isso, um F5 restaura a
   * sessão velha salva no localStorage mesmo com o React state já zerado.
   */
  async function forceSignOut() {
    await supabase.auth.signOut().catch(() => {
      // Servidor pode recusar o /logout (sessão já revogada lá) — segue e limpa local mesmo assim.
    });
    try {
      const ref = new URL(import.meta.env.VITE_SUPABASE_URL as string).hostname.split('.')[0];
      localStorage.removeItem(`sb-${ref}-auth-token`);
    } catch {
      // Ambiente sem localStorage (SSR/teste) ou URL ausente — nada a limpar.
    }
  }

  async function rejectTenantMismatch(currentEmpresa: Empresa | null) {
    const tenantSlug = getConfiguredTenantSlug();
    const companyName = currentEmpresa?.nome ?? 'outra empresa';
    const message = tenantSlug
      ? `Seu usuário está vinculado a ${companyName}. Acesse pelo site correto da sua empresa.`
      : `Seu usuário está vinculado a ${companyName}. Este site não está disponível para a sua empresa.`;

    setAuthError(message);
    setPerfil(null);
    setEmpresa(null);
    await forceSignOut();
    return { tenantMismatch: message, missingProfile: null as string | null };
  }

  // Item 5: usuário desligado não acessa mais. Bloqueia no login e limpa a sessão.
  async function rejectDesligado() {
    const message = 'Sua conta foi desligada. Contate o administrador.';
    setAuthError(message);
    setPerfil(null);
    setEmpresa(null);
    await forceSignOut();
    return { tenantMismatch: null as string | null, missingProfile: message };
  }

  async function fetchPerfil(userId: string): Promise<{ tenantMismatch: string | null; missingProfile: string | null }> {
    setPerfilLoading(true);
    setAuthError(null);
    try {
      // Aumentado para 7 tentativas com backoff exponencial (cap 8 s)
      // para tolerar banco sob alta carga. Delays: 500ms → 1s → 2s → 4s → 8s → 8s → 8s,
      // cada um sorteado entre a metade e o valor cheio (16/10/2026).
      const MAX_ATTEMPTS = 7;
      const BASE_DELAY_MS = 500;
      const MAX_DELAY_MS = 8000;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        // Tentativa primária: com join de setores e empresas.
        //
        // `empresas!perfis_empresa_id_fkey` e não `empresas`: existe MAIS DE UM
        // caminho entre `perfis` e `empresas`, e sem o nome da chave o PostgREST
        // recusa a consulta inteira (PGRST201). Ver `EMBED_EMPRESA` em
        // `services/empresas.service.ts` para o porquê.
        const { data, error } = await supabase
          .from('perfis')
          .select('*, setores!perfis_setor_id_fkey(id, nome), empresas!perfis_empresa_id_fkey(id, nome, slug, ativo, config, criado_em, atualizado_em)')
          .eq('id', userId)
          .maybeSingle();

        if (error) {
          console.warn(`[useAuth] fetchPerfil erro (tentativa ${attempt}/${MAX_ATTEMPTS}):`, error.message, '— tentando sem join...');

          // Fallback sem join (evita falha de RLS em relação)
          const { data: data2, error: error2 } = await supabase
            .from('perfis')
            .select('*')
            .eq('id', userId)
            .maybeSingle();

          if (error2) {
            console.error('[useAuth] fetchPerfil falhou mesmo sem join:', error2.message);
            // Não retorna — deixa o backoff retentar
          } else if (data2) {
            // ── Validar tenant no fallback também (sem join, empresa_id está no perfil)
            const tenantSlug = getConfiguredTenantSlug();
            const isSuperAdmin = (data2 as Perfil).perfil === 'super_admin';
            // Item 5: conta desligada não acessa (super_admin nunca é bloqueado).
            if (!isSuperAdmin && (data2 as Perfil).situacao === 'desligado') {
              return rejectDesligado();
            }
            // Impersonação atravessa tenant — super_admin pode entrar como usuário de outra empresa.
            const empresaDoPerfil = (data2 as Perfil).empresa_id;
            if (!isSuperAdmin && !getImpersonacaoAtiva() && tenantSlug && empresaDoPerfil) {
              // Buscar slug da empresa do usuário
              const { data: empData } = await supabase
                .from('empresas')
                .select('id, nome, slug, ativo, config, criado_em, atualizado_em')
                .eq('id', empresaDoPerfil)
                .maybeSingle();
              if (empData && !siteAceitaEmpresa(tenantSlug, empData as Empresa)) {
                return rejectTenantMismatch(empData as Empresa);
              }
              aplicarEmpresa((empData as Empresa) ?? null);
            } else {
              setEmpresa(null);
            }
            aplicarPerfil(data2 as Perfil);
            ultimaLeituraPerfil.current = { usuarioId: userId, em: Date.now() };
            return { tenantMismatch: null, missingProfile: null };
          }
        } else if (data) {
          const { empresas: emp, ...perfilData } = data as Perfil & { empresas?: Empresa };
          const nextPerfil = perfilData as Perfil;
          const tenantSlug = getConfiguredTenantSlug();
          const isSuperAdmin = nextPerfil.perfil === 'super_admin';

          // Item 5: conta desligada não acessa (super_admin nunca é bloqueado).
          if (!isSuperAdmin && nextPerfil.situacao === 'desligado') {
            return rejectDesligado();
          }

          // Impersonação atravessa tenant — super_admin pode entrar como usuário de outra empresa.
          if (!isSuperAdmin && !getImpersonacaoAtiva() && tenantSlug && emp && !siteAceitaEmpresa(tenantSlug, emp)) {
            return rejectTenantMismatch(emp);
          }

          aplicarPerfil(nextPerfil);
          aplicarEmpresa(emp ?? null);
          ultimaLeituraPerfil.current = { usuarioId: userId, em: Date.now() };
          return { tenantMismatch: null, missingProfile: null };
        }

        // Perfil ainda não criado pelo trigger — backoff exponencial com cap
        if (attempt < MAX_ATTEMPTS) {
          // Com sorteio: sem ele, quem entrou no mesmo minuto tentava de novo
          // no mesmo milissegundo. Ver `atrasoDaTentativa`.
          const delay = atrasoDaTentativa(attempt, { baseMs: BASE_DELAY_MS, tetoMs: MAX_DELAY_MS });
          console.info(`[useAuth] perfil não encontrado, aguardando ${delay}ms (tentativa ${attempt}/${MAX_ATTEMPTS})...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }

      // Todas as tentativas esgotadas sem encontrar perfil
      const missingProfile = 'Login encontrado, mas o perfil do usuário ainda não foi criado no banco. Tente novamente em alguns instantes ou entre em contato com o administrador.';
      console.error('[useAuth] fetchPerfil: perfil não encontrado após', MAX_ATTEMPTS, 'tentativas.');
      setAuthError(missingProfile);
      return { tenantMismatch: null, missingProfile };
    } catch (e) {
      console.error('[useAuth] fetchPerfil inesperado:', e);
      return { tenantMismatch: null, missingProfile: null };
    } finally {
      setPerfilLoading(false);
    }
  }

  async function refreshPerfil() {
    if (user) await fetchPerfil(user.id);
  }

  useEffect(() => {
    let mounted = true;

    // Restaurar sessão existente
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mounted) return;
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        fetchPerfil(s.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    // Ouvir mudanças de auth
    // IMPORTANTE: ignorar TOKEN_REFRESHED / USER_UPDATED / INITIAL_SESSION para não
    // remontar a árvore quando o usuário volta para a aba do navegador (bug #1).
    // Apenas SIGNED_IN (novo login) e SIGNED_OUT devem disparar side-effects.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!mounted) return;

      /*
       * O Realtime precisa do token ANTES de qualquer outra coisa aqui.
       *
       * O walrus reavalia a RLS de cada linha do WAL no papel do assinante. Sem
       * `setAuth`, o socket carrega a chave anônima até que o supabase-js
       * resolva propagar a sessão sozinho — e nessa janela o papel é `anon`,
       * que não tem GRANT nas funções do painel usadas pelas policies. O erro
       * sobe de `apply_rls` para `list_changes` e derruba o lote de eventos de
       * TODOS os assinantes, não só do anônimo (33 lotes perdidos em 24h, em
       * 31/08/2026).
       *
       * Fica FORA dos `if` de evento de propósito: `TOKEN_REFRESHED` é
       * justamente quando o token velho deixou de valer, e é o caso que mais
       * some sozinho de madrugada. Chamar aqui não re-renderiza nada — não
       * mexe em estado do React.
       *
       * O GRANT a `anon` da migration 20260901110000 cobre o mesmo buraco pelo
       * outro lado. Os dois existem: este evita o papel errado, aquele evita
       * que o papel errado derrube a replicação.
       */
      try { supabase.realtime.setAuth(s?.access_token ?? null); } catch { /* socket ainda não existe */ }

      // Só atualizamos session/user em eventos relevantes — assim o React não re-renderiza
      // o AuthProvider a cada refresh silencioso de token (que ocorre ao voltar para a aba).
      if (_event === 'SIGNED_OUT') {
        if (!isManualSignOut.current) {
          // Logout inesperado: sessão expirou ou token foi revogado
          setAuthError('Sua sessão expirou. Por favor, faça login novamente.');
        }
        isManualSignOut.current = false;
        ultimaLeituraPerfil.current = null;
        limparCacheCurto();
        setSession(null);
        setUser(null);
        setPerfil(null);
        setEmpresa(null);
        setLoading(false);
        return;
      }
      if (_event === 'SIGNED_IN') {
        aplicarSessao(s);
        if (s?.user && !isSigningIn.current) {
          // Mesma pessoa voltando para a aba: o perfil que está na memória vale.
          // Ver `RELEITURA_PERFIL_NO_FOCO_MS`.
          const ultima = ultimaLeituraPerfil.current;
          // Outra pessoa na mesma aba: nada do que foi lido pela RLS da anterior vale.
          if (ultima && ultima.usuarioId !== s.user.id) limparCacheCurto();
          const mesmaPessoaRecente = ultima?.usuarioId === s.user.id
            && Date.now() - ultima.em < RELEITURA_PERFIL_NO_FOCO_MS;
          if (!mesmaPessoaRecente) fetchPerfil(s.user.id);
        }
        return;
      }
      // TOKEN_REFRESHED, USER_UPDATED, INITIAL_SESSION: só atualiza a session
      // (para manter o access_token válido) sem recarregar o perfil nem re-renderizar
      // a UI a ponto de perder estado de formulários em andamento.
      if (s) {
        aplicarSessao(s);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchPerfil recriada a cada render; rodar só uma vez no mount é intencional.
  }, []);

  async function signIn(identifier: string, password: string) {
    let email = identifier.trim();

    // Nome de usuário vira e-mail por RPC (SECURITY DEFINER: roda antes de
    // autenticar, então não há sessão para a RLS avaliar).
    //
    // A pergunta NÃO é "tem arroba?", e já foi. `camila@ribeiro` é um nome de
    // usuário legítimo do sistema — o arroba está no cadastro dela — e a regra
    // antiga o mandava direto ao GoTrue como se fosse endereço, onde nunca
    // existiria. Ela não conseguia entrar pelo próprio login.
    //
    // A pergunta certa é "isto é um endereço para o qual dá para ENVIAR
    // e-mail?", e `parecEmailEntregavel` responde exigindo ponto e TLD no
    // domínio. `fulano@gmail.com` e `fulano@interno.sistema` continuam indo
    // direto, pelo mesmo caminho de sempre; `camila@ribeiro` passa a ser
    // tratado como o nome de usuário que é.
    if (!pareceEmailEntregavel(email)) {
      const tenantSlug = getConfiguredTenantSlug();
      let emailResult: string | null = null;
      let lookupError: unknown = null;

      if (tenantSlug) {
        const { data, error } = await supabase.rpc('buscar_email_por_usuario_empresa', {
          p_usuario: email,
          p_empresa_slug: tenantSlug,
        });
        if (!error && data) {
          emailResult = data as string;
          lookupError = null;
        } else {
          lookupError = error;
        }
      }

      if (!emailResult) {
        const { data, error } = await supabase
          .rpc('buscar_email_por_usuario', { p_usuario: email });
        if (!error && data) {
          emailResult = data as string;
          lookupError = null;
        } else {
          lookupError = error;
        }
      }

      if (lookupError || !emailResult) {
        // Tem arroba e a busca não achou: pode ser um endereço de domínio
        // estranho que o teste de entregabilidade recusou. Deixa o GoTrue
        // decidir, que é exatamente o que acontecia antes desta mudança —
        // nenhum login que funcionava para de funcionar por causa dela.
        if (!email.includes('@')) {
          // Identificador que não resolve: `fn_log_login_recusado` confirma no
          // banco se existe alguém com esse usuário/e-mail e só grava nesse caso —
          // então isto não enche a trilha com nomes inventados.
          void registrarLoginRecusado(identifier.trim(), 'usuario_nao_encontrado');
          return { error: 'Usuário não encontrado neste site. Tente novamente com seu e-mail ou confirme se o cadastro está vinculado à empresa correta.' };
        }
      } else {
        email = emailResult;
      }
    }

    isSigningIn.current = true;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        // Toda recusa é registrada, com o motivo separado: senha errada e e-mail
        // não confirmado são problemas diferentes, e distingui-los na trilha é o
        // que permite reconhecer força bruta em vez de cadastro pela metade.
        const motivo = error.message.toLowerCase().includes('email not confirmed')
          ? 'email_nao_confirmado'
          : error.message.toLowerCase().includes('invalid login credentials')
            ? 'credenciais_invalidas'
            : 'erro_autenticacao';
        void registrarLoginRecusado(email, motivo);

        if (motivo === 'email_nao_confirmado') {
          return { error: 'Email não confirmado. Entre em contato com o administrador.' };
        }
        if (motivo === 'credenciais_invalidas') {
          return { error: 'Credenciais inválidas. Verifique seu usuário e senha.' };
        }
        return { error: error.message };
      }
      if (data.user) {
        const { tenantMismatch, missingProfile } = await fetchPerfil(data.user.id);
        if (tenantMismatch || missingProfile) {
          // Senha correta, empresa errada. É o caso mais importante desta lista
          // do ponto de vista de segurança: credencial válida tentando entrar
          // pelo site de outra operação.
          void registrarLog({
            acao: 'acesso_negado',
            categoria: 'seguranca',
            severidade: 'critico',
            descricao: tenantMismatch
              ? 'Entrou com senha correta em um site de outra empresa — acesso negado'
              : 'Entrou com senha correta sem perfil cadastrado — acesso negado',
            tabela: 'auth.users',
            registroId: data.user.id,
            alvoTipo: 'usuario',
            detalhes: { motivo: tenantMismatch ?? missingProfile },
          });
          await forceSignOut();
          return { error: tenantMismatch ?? missingProfile };
        }

        // `void` e não `await`: login é o caminho mais sensível a latência do
        // sistema, e a requisição do log completa sozinha — ela não está
        // amarrada ao ciclo de vida de nenhum componente. O carimbo de tempo é
        // do banco (`criado_em DEFAULT now()`), então a ordem na trilha continua
        // certa mesmo que a resposta chegue depois da navegação.
        void registrarLog({
          acao: 'login',
          categoria: 'autenticacao',
          descricao: 'Entrou no sistema',
          tabela: 'auth.users',
          registroId: data.user.id,
          alvoTipo: 'usuario',
          detalhes: { por: identifier.includes('@') ? 'email' : 'usuario' },
        });
      }
      return { error: null };
    } finally {
      isSigningIn.current = false;
    }
  }

  async function signOut() {
    // No «Entrar como», sair é voltar à conta do super admin. O logout comum
    // derruba TODAS as sessões da conta (escopo global): tirava a pessoa de
    // verdade do celular e do computador dela, e desligava o aviso do aparelho.
    if (getImpersonacaoAtiva()) { await sairImpersonacao(); return; }
    isManualSignOut.current = true;
    // Antes de derrubar a sessão: depois do signOut, `auth.uid()` é nulo e a
    // função de log não tem como saber quem saiu.
    await registrarLog({
      acao: 'logout',
      categoria: 'autenticacao',
      descricao: 'Saiu do sistema',
      tabela: 'auth.users',
      registroId: perfil?.id ?? null,
      alvoTipo: 'usuario',
    });
    // Aparelho compartilhado não segue recebendo o aviso de quem saiu.
    await esquecerAparelhoAoSair();
    await forceSignOut();
    // Os instantâneos de tela são o que faz o Gestão reabrir já pintado. Trocar
    // de usuário na mesma aba é caminho real (o suporte faz isso o dia inteiro),
    // e a primeira tela do próximo não pode nascer com os números do anterior.
    esquecerInstantaneos();
    limparCacheCurto();
    ultimaLeituraPerfil.current = null;
    setPerfil(null);
    setEmpresa(null);
    setUser(null);
    setSession(null);
    setAuthError(null);
  }

  // Carimba no Sentry quem está usando o sistema. Sem isto um erro chega sem
  // dono, e aqui quase todo problema é descoberto por um operador reclamando —
  // é o que liga o relato ao relatório. Vai só id, usuário e cargo: nome e
  // e-mail não são necessários para achar a pessoa e não precisam sair daqui.
  useEffect(() => {
    if (perfil?.id) {
      identificarUsuario({ id: perfil.id, usuario: perfil.usuario, cargo: perfil.perfil });
    } else {
      limparUsuario();
    }
  }, [perfil?.id, perfil?.usuario, perfil?.perfil]);

  /*
   * As equipes que eu lidero, relidas junto com o perfil (o objeto só muda
   * quando o conteúdo muda — ver `aplicarPerfil`, e é na releitura do perfil,
   * no foco da aba, que uma liderança nova passa a valer).
   *
   * Falha de leitura deixa a lista vazia: a pessoa segue com a equipe do
   * cadastro, que é o comportamento de antes.
   */
  useEffect(() => {
    const id = perfil?.id;
    if (!id) { setEquipesLideradas(SEM_EQUIPES); return; }
    let ativo = true;
    void buscarEquipeMembros({ pessoaId: id, papel: 'lider' })
      .then((vinculos) => {
        if (!ativo) return;
        const ids = [...new Set(vinculos.map(l => l.equipe_id).filter((e): e is string => !!e))].sort();
        setEquipesLideradas(atual => (atual.length === ids.length && atual.every((e, i) => e === ids[i]) ? atual : ids));
      })
      .catch((e: unknown) => console.warn('[useAuth] equipes lideradas:', e instanceof Error ? e.message : e));
    return () => { ativo = false; };
  }, [perfil]);

  /*
   * A regra de negócio do setor da pessoa (Nosso produto ou Cofen) decide o
   * que `isPaguePlay` responde para a empresa dela — ver `lib/regraDoSetor.ts`.
   * Sem setor, ou leitura que falha (base sem a coluna), não registra nada e o
   * app segue pela empresa, como antes. Só na cobrança: Comercial e RH não têm
   * regra de setor (kauan, 02/10/2026).
   */
  const ehCobranca = produtoDaEmpresa(empresa) === 'cobranca';
  useEffect(() => {
    const setorId = ehCobranca ? perfil?.setor_id ?? null : null;
    const slug = empresa?.slug ?? null;
    if (!setorId || !slug) { definirRegraDaSessao(null); return; }
    let ativo = true;
    void supabase.from('setores').select('regra').eq('id', setorId).maybeSingle()
      .then(({ data, error }) => {
        if (!ativo) return;
        const regra = (data as { regra?: unknown } | null)?.regra;
        if (error || !ehRegraDoSetor(regra)) {
          if (error) console.warn('[useAuth] regra do setor:', error.message);
          definirRegraDaSessao(null);
          return;
        }
        definirRegraDaSessao({ slug, regra });
      });
    return () => { ativo = false; };
  }, [perfil?.setor_id, empresa?.slug, ehCobranca]);

  const value: AuthContextType = {
    user, session, perfil, equipesLideradas, empresa, loading, perfilLoading, authError,
    signIn, signOut, refreshPerfil,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- arquivo exporta Provider + hook consumidor, padrão já usado no resto do projeto.
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}

/** `useAuth` para quem também vive fora do `AuthProvider` (o `EmpresaProvider` nos testes). */
// eslint-disable-next-line react-refresh/only-export-components -- hook irmão de useAuth, mesmo arquivo do Provider.
export function useAuthOpcional(): AuthContextType | undefined {
  return useContext(AuthContext);
}