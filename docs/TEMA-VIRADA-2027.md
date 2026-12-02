# Tema da virada 2026 → 2027 — estado e passagem

Branch: `feat/tema-virada-2027` (saiu do `main` em 01/12/2026, por cima de `e6b65611`),
no `main` desde 02/12/2026. Feito com o Cleber entre 30/11 e 02/12/2026. Este arquivo é o ponto de partida para
quem continuar o tema em outra sessão.

## O que é

A virada **não é um tema novo**: é uma **fase do tema de Natal**. Ela liga sozinha em
01/12/2026 00:00 (Brasília) para quem já abriu o presente do Natal, e vai até o fim do ano.
Quem decide é `src/components/Natal/virada/fase.ts` (`useVirada()`).

- `?virada=1` / `?virada=0` na URL força a fase neste navegador (fica no `localStorage`).
- Antes de 01/12 tudo continua sendo o Natal de novembro, sem mudança nenhuma.

## O que muda na virada

| Onde | O quê | Arquivos |
|---|---|---|
| Menu (marca) | «Feliz 2027» em dourado | `Natal/MarcaNatal.tsx` |
| Analítico | O trenzinho sai; entra a **roda-gigante de LED** no vão do cabeçalho, com a bilheteria à esquerda e o bilhete do embarque à direita | `virada/FaixaDaRoda.tsx`, `virada/roda/*`, `Layout.tsx`, `pages/Analitico/index.tsx` (marcas `data-roda-*`) |
| Roda | 8 cabines, 2 pessoas do **mesmo setor** por cabine, sorteadas da fila do trem (`natal_trem_inscricoes`). Só **par completo** embarca. **Sem par na fila, a roda espera parada** («Esperando a fila» no bilhete) e dá a partida quando entram 2 do mesmo setor. O setor fica gravado na cabine (transferido depois continua com o setor com que girou) | `virada/roda/cabines.ts`, `RodaGigante.tsx`, migration `20261130180000` |
| Bilheteria | Cartão em desenho animado: barraquinha com o boneco de neve vendendo, pipoca, algodão-doce, ingresso de papel carimbado | `virada/roda/CartaoDoTicket.tsx`, `ticket.css` |
| Cabine | **Foto da dupla**: câmera na cabine; só sai quando **os dois** clicam; contagem, flash, som; 4 modelos de imagem; baixar PNG | `virada/foto/*` |
| Livro | **Livro de recordações**: a foto entra só quando **os dois** mandam; capa de Natal + Ano Novo, páginas que viram | `virada/foto/LivroDeRecordacoes.tsx`, `livro.ts`, migration `20261201160000` |
| Acordos (chalé) | Vira a **ceia**: todo mundo reunido, TV com a contagem para 2027 | `Natal/chale/Ceia.tsx`, `Sala.tsx`, `Convidados.tsx`, `TrenoNoChale.tsx` |
| Dashboard | **Praia de férias** no card do recorte; **sol 3D** na saudação (puxar escurece a tela; largar no mar = pôr do sol; **segurar parado carrega e solta a onda de choque**, que clareia tudo e devolve o sol; `Esc` sai; cards e objetos da praia fazem **sombra seguindo o sol**); fogos no fundo; sem varal e sem neve | `virada/PraiaDoRecorte.tsx`, `virada/SolDaSaudacao.tsx`, `virada/solGlobo.ts`, `virada/solBrincadeira.ts`, `virada/sombrasDoSol.ts`, `virada/solSom.ts`, `CenaNatal.tsx`, `BonecoDeNeve.tsx`, `BolaDaSaudacao.tsx` |
| Acordo salvo | Rojão em vez da festa de Natal | `virada/rojao.ts` |

## ⚠️ Banco: duas migrations NÃO aplicadas

As duas estão só no arquivo. **Nada foi rodado no banco.** O banco é produção. Pela regra
do `CLAUDE.md`, cada operação precisa do «pode» explícito do Cleber antes de rodar.

1. `supabase/migrations/20261130180000_natal_roda_cabines.sql`: o sorteio das cabines
   (`natal_roda_voltas`, `natal_roda_cabines`, `fn_natal_roda_cabines`). **Sem ela, em
   produção a roda fica parada em «Esperando a fila»** (e pergunta de novo a cada 20 s:
   aplicou, ela começa a girar sozinha). No `npm run dev`, sem a função, o sorteio sai do
   navegador (`cabines.ts`, `sortearAqui`). Testada no PGlite: `virada/roda/cabines.sql.test.ts`.
2. `supabase/migrations/20261201160000_natal_livro_recordacoes.sql`: o livro
   (`natal_livro_fotos`, `fn_natal_livro_enviar`, `fn_natal_livro_estado`, `fn_natal_livro_ler`).
   **Depende da 1** (confere quem estava na cabine em `natal_roda_cabines`). Sem ela, no
   dev o livro fica no `localStorage`. Testada no PGlite: `virada/foto/livro.sql.test.ts`.

O combinado da foto (os dois clicarem) **não usa banco**: vai por broadcast público do
Supabase Realtime (`virada/foto/canal.ts`, tópico `roda-foto-<chave>-<cabine>`), igual ao
«digitando» das solicitações de WhatsApp. No banco só fica o aceite do livro: a semente
da foto e quem mandou. Nenhuma imagem é guardada; o desenho sai da semente
(`virada/foto/modelos.tsx`). **Mudar a ordem de `MODELOS` ou das listas de frases muda
as fotos que já estão no livro.** Para incluir modelo ou frase, acrescente no fim.

## Como testar no localhost (sem login e sem banco)

`npm run dev -- --port 8080 --strictPort --host 127.0.0.1`. No Windows, rode o vitest e o
dev pelo PowerShell, porque o Git Bash quebra o runner. Depois abra:

- `http://127.0.0.1:8080/lab-virada.html`: a roda-gigante no Analítico de mentira.
- `…/lab-virada.html?aba=dashboard`: praia + sol (puxe o sol; largue no mar; segure parado ~3 s para a onda de choque; `Esc` sai).
- `…/lab-virada.html?fila=vazia`: a roda esperando a fila. `?fila=chega`: vazia, e 8 s depois chega um par (a partida).
- `…/lab-virada.html?aba=acordos`: a ceia no chalé.
- `…/lab-virada.html?aba=fotos`: os 4 modelos da foto lado a lado (`&frase=N` troca as frases).
- **Foto da dupla, em duas abas:** `?eu=1` numa aba (Cleber) e `?eu=2` noutra (Ana). Os
  dois ficam na **cabine 4** em todas as voltas. Cada aba clica na câmera da cabine, a foto
  sai nas duas, e cada uma manda para o livro. As abas conversam pelo `BroadcastChannel`.
- **Uma aba só:** `?eu=1&par=auto`. A Ana de mentira clica e manda sozinha, logo depois de você.
- Outros parâmetros: `&tema=dark`, `&leve=1` (modo leve), `&agenda=fechado` (roda fora do horário).
- O livro do lab fica no `localStorage` (`virada:livro:local`). Para recomeçar, rode
  `localStorage.clear()` no console.
- O botão «Próximo embarque» (só no dev) adianta o relógio até a próxima cabine.

Testes: `npx vitest run src/components/Natal` (267 passando em 02/12) e
`npm run typecheck`. `npx tsc --noEmit` sem `-p` não verifica nada.

## Regras que o Cleber deixou (valem para qualquer mudança no tema)

- **Personagem que já existe se reaproveita como está.** O boneco de neve é sempre o
  `DesenhoBoneco` (`BonecoDeNeve.tsx`); renas e trenó são `Natal/Treno.tsx`. Não redesenhar.
- **Nada de `prefers-reduced-motion`.** O Windows dele está em «melhor desempenho», o
  navegador avisa `reduce`, e tudo ficava parado. Quem desliga animação é o modo leve
  (`useModoLeve`) e a escolha do CreatorsLab (`creatorsLab:movimento`). Testar com
  `reducedMotion: 'reduce'` no Playwright.
- **PCs da operação são fracos** (8 GB, vídeo integrado). Animação só com
  `transform`/`opacity`, uma por elemento; o que é parado é um desenho só. Com ninguém
  olhando, `lib/atencao.ts` pausa o CSS.
- Desenho animado de verdade, com contorno escuro grosso e sombra deslocada. Nada de card
  «informativo» genérico.
- Não abrir janela de navegador para conferir: fotos headless com Playwright.

## Pendências e ideias que ficaram para depois

- Aplicar as 2 migrations (com o «pode» do Cleber).
- Sol do Dashboard: a onda de choque e as sombras entraram em 02/12. Ideias não feitas:
  óculos ao escurecer, água de coco e o sol se pondo sozinho à meia-noite do dia 31.
- Varal do Dashboard: saiu na virada. O Cleber disse «vai ser outra coisa», ainda não definida.
- Letreiro «FELIZ 2027» do Analítico: apagado. O Cleber vai pôr outra coisa no lugar.
- Livro: é um só para todas as empresas (como a roda). Se precisar separar, filtre em
  `fn_natal_livro_ler`.

## Como subir mudanças (fluxo da casa)

- Adicione arquivo por arquivo (`git add <arquivo>`), nunca `git add -A`/`.`: outras
  sessões mexem na mesma pasta.
- `git fetch` antes do push; nunca `--force`.
- Migration nova: avise o Cleber, porque é ele quem aplica, e mostre o SQL exato.
