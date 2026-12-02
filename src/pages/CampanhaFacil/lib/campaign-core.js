// ─────────────────────────────────────────────────────────────────────────────
// Lógica pura do Campanha Fácil — PORTADA VERBATIM do app original (vanilla JS).
// Só o cabeçalho/rodapé mudaram: IIFE global → ES module export. NÃO alterar a
// lógica aqui; se precisar mexer no comportamento, alinhar com o app de origem.
// Tipos públicos ficam em campaign-core.d.ts.
// ─────────────────────────────────────────────────────────────────────────────

  const DEFAULT_DISCOUNTS = Object.freeze({
    overdue: 7,
    settlement: 30,
    interest: 0,
    bundle: 15,
    annual: 25,
    // Pix Automático em 21x (09/10/2026): desconto sobre o Valor Aberto
    // (21/10/2026; antes, sobre o valor com juros).
    pix_automatico: 5,
    // Cartão Recorrente (27/10/2026): a mesma conta do Pix Automático, com o
    // próprio desconto.
    cartao_recorrente: 5,
  });

  /** Pix Automático e Cartão Recorrente: o padrão é 21 parcelas. */
  const PIX_AUTO_PARCELAS = 21;

  /**
   * Em quantas vezes cada modalidade parcelada sai (16/10/2026): o 12x
   * continua, e entram 20x e 21x em todas — cartão (quitação e anual) e Pix
   * Automático (com e sem desconto).
   */
  const PARCELAMENTOS = Object.freeze([12, 20, 21]);

  /**
   * A junção parcelada (20/10/2026): o mesmo valor da {{juncao}}, já com o
   * desconto, em 6x ou 12x. A mensagem mostra só o valor de cada parcela.
   */
  const PARCELAMENTOS_JUNCAO = Object.freeze([6, 12]);

  /**
   * Dados do cliente que vêm do mailing e a mensagem pode citar (16/10/2026):
   * endereço, cidade, local de trabalho, ocupação e tempo de atraso. Nenhum é
   * valor: a mensagem que só usa estes continua servindo ao relatório 245.
   *
   * Cada exportação chama a coluna de um jeito, então vale o primeiro nome de
   * `names` que existir e, sem nenhum, a coluna cujo nome contém um dos
   * `partials` (e nenhum dos `excludes` — «Endereço de e-mail» não é endereço).
   * Coluna ausente deixa a variável vazia; a campanha avisa no «Revisar».
   */
  const MAILING_FIELDS = Object.freeze([
    {
      key: "endereco", header: "Endereço",
      names: ["Endereço", "Endereco", "Endereço Residencial", "Endereço Completo", "Logradouro"],
      partials: ["ENDERECO", "LOGRADOURO"],
      excludes: ["EMAIL", "ELETRONICO", "TRABALHO", "COMERCIAL", "EMPRESA", "AVALISTA"],
    },
    {
      key: "cidade", header: "Cidade",
      names: ["Cidade", "Município", "Municipio", "Cidade Residencial"],
      partials: ["CIDADE", "MUNICIPIO"],
      excludes: ["TRABALHO", "COMERCIAL", "EMPRESA", "NASC", "AVALISTA"],
    },
    {
      key: "local_trabalho", header: "Local de trabalho",
      names: ["Local de Trabalho", "Local Trabalho", "Empresa onde trabalha", "Empresa Trabalho", "Empregador"],
      partials: ["LOCALDETRABALHO", "LOCALTRABALHO", "EMPREGADOR", "EMPRESATRABALHO", "TRABALHO"],
      excludes: ["ENDERECO", "CIDADE", "FONE", "TELEFONE", "RAMAL", "AVALISTA"],
    },
    {
      key: "ocupacao", header: "Ocupação",
      names: ["Ocupação", "Ocupacao", "Profissão", "Profissao"],
      partials: ["OCUPACAO", "PROFISSAO"],
      excludes: [],
    },
    {
      key: "tempo_atraso", header: "Tempo de atraso",
      // «Atraso» é a coluna do 245: os dias desde o vencimento.
      names: ["Tempo de atraso", "Dias de atraso", "Dias em atraso", "Dias Atraso", "Atraso"],
      partials: ["DIASDEATRASO", "DIASEMATRASO", "DIASATRASO", "TEMPODEATRASO", "TEMPOATRASO", "ATRASODIAS"],
      excludes: ["PARCELA"],
    },
    // O avalista do contrato (28/10/2026): «Nome Avalista» e «CPF Avalista»,
    // as colunas AI e AJ do relatório. O CPF sai mascarado como o {{cpf}}.
    {
      key: "nome_avalista", header: "Nome do avalista",
      names: ["Nome Avalista", "Nome do Avalista", "Avalista"],
      partials: ["NOMEAVALISTA", "NOMEDOAVALISTA"],
      excludes: [],
    },
    {
      key: "cpf_avalista", header: "CPF do avalista",
      names: ["CPF Avalista", "CPF do Avalista", "CPF/CNPJ Avalista"],
      partials: ["CPFAVALISTA", "CPFDOAVALISTA", "CPFCNPJAVALISTA"],
      excludes: [],
    },
  ]);

  const DEFAULT_SENDERS = Object.freeze([]);

  const TEMPLATES = Object.freeze([
    {
      id: "garanta-desconto",
      name: "GARANTA SEU DESCONTO HOJE",
      category: "Cobrança",
      description: "Oferta completa com parcela, junção, quitação e plano anual.",
      body: `*🌟 GARANTA SEU DESCONTO HOJE*

Olá *{{primeiro_nome}}*, *protocolo {{protocolo}}*.

A *{{empresa}}* liberou DESCONTOS especiais nas suas parcelas.

1️⃣ *Pagamento do valor em atraso: {{parcela_desconto}}*
2️⃣ *Pagamento da junção (em atraso + próxima): {{juncao}}*
3️⃣ *Quitação via Pix: {{quitacao}}*
4️⃣ *Quitação no cartão: {{cartao_quitacao}} (sem juros, podendo ser de terceiros)*
5️⃣ *Plano anual no cartão: {{cartao_anual}}*
6️⃣ *PIX AUTOMÁTICO em {{pix_automatico_desconto_21x}}*

💬 *Estamos à disposição! Qual opção de pagamento você escolhe?*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "em-dia",
      name: "EM DIA",
      category: "Relacionamento",
      description: "Reconhecimento com benefício para clientes em dia.",
      body: `🚨 *{{primeiro_nome}}, condição exclusiva liberada!*

📄 Protocolo: *{{protocolo}}*

Você foi selecionada para uma condição especial em seu contrato com a *{{empresa}}* com benefícios exclusivos:

🟢 {{pct_quitacao}} de desconto na quitação total
🎁 + 6 meses de acesso gratuitos

ou

🔁 PIX automático nas parcelas
💳 {{pct_pix_automatico}} de desconto em cada pagamento

⏰ *Prazo final: HOJE às 23:59 (improrrogável)*

👇 Escolha uma opção para continuar:

1️⃣ *Quitar com {{pct_quitacao}} de desconto*
2️⃣ *Ativar PIX automático ({{pct_pix_automatico}} OFF)*
3️⃣ *Falar com atendimento*

👉 Responda com o número da opção 😉
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "preventivo",
      name: "MENSAGEM DE PREVENTIVO",
      category: "Preventivo",
      description: "Contato do dia para auxiliar o cliente sobre o contrato.",
      // Não afirma que o pagamento está agendado para hoje: o relatório
      // cadastral não traz data de pagamento, então a frase antiga afirmava um
      // fato que ninguém conferiu — e o cliente respondia dizendo que não tinha
      // agendado nada.
      body: `📌*LEMBRETE DE PAGAMENTO*

Olá *{{nome}}*, tudo bem? Estou entrando em contato hoje para te auxiliar com o seu contrato *{{contrato}}* da *{{empresa}}*.

Para facilitar, caso ainda não tenha realizado o pagamento posso encaminhar o link PIX?

1️⃣ *Preciso do link PIX para pagamento da minha parcela*
2️⃣ *Ativar PIX automático ({{pct_pix_automatico}} OFF)*
3️⃣ *Quero quitar meu contrato com desconto EXCLUSIVO*
4️⃣ *Já realizei o pagamento e enviarei o comprovante*

Aguardamos sua escolha para seguirmos com o melhor atendimento!
_Agradecemos pela parceria e confiança._
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "negociacao-recebida",
      name: "SOLICITAÇÃO DE NEGOCIAÇÃO RECEBIDA",
      category: "Retorno",
      description: "Resposta para quem demonstrou interesse em negociar.",
      body: `*📌SOLICITAÇÃO DE NEGOCIAÇÃO RECEBIDA*

Olá *{{nome}}*, tudo bem?

Identificamos que você acessou nosso site e demonstrou interesse em negociar seu contrato *{{contrato}}* com a *{{empresa}}*.

Estou aqui para te ajudar a encontrar a melhor condição para regularização 💬

Por favor, me informe qual opção você deseja:

1️⃣ Quero receber proposta para negociação da minha parcela
2️⃣ Tenho interesse em quitar meu contrato com desconto especial
3️⃣ Quero falar com um atendente

Fico no aguardo da sua resposta para seguirmos com a melhor solução para você 😊
Agradecemos seu interesse e estamos à disposição!
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "regularizacao-um-minuto",
      name: "ATENÇÃO: REGULARIZAÇÃO EM 1 MINUTO!",
      category: "Entrada",
      description: "Abordagem curta para confirmar ou concluir o pagamento.",
      body: `*ATENÇÃO: REGULARIZAÇÃO EM 1 MINUTO!*

🚨 *Atenção, temos uma pendência com a {{empresa}}!*
*{{nome}}*
Para liberar todo o seu acesso, precisamos resolver um detalhe rapidinho.
*(Contrato {{contrato}})*

Me responde só:

1️⃣ - *Já quitei, pode verificar!*
2️⃣ - *Quero fazer o pagamento agora e continuar aproveitando!*

O que você prefere? Vamos resolver isso juntos? 😉

👉 PROMOÇÃO BLACK ANTECIPADA: LIBERE SEU CPF SERASA COM DESCONTO!
⚠️ INFORME IMPORTANTE: Verifique agora a situação do seu CPF e aproveite as condições especiais da Black Friday antecipada!`,
    },
    {
      id: "boleto-venceu",
      name: "SEU BOLETO VENCEU? PAGUE COM DESCONTO",
      category: "Cobrança",
      description: "Oferta objetiva para boleto vencido.",
      body: `*_SEU BOLETO VENCEU? PAGUE COM DESCONTO_*

Olá *_{{nome}}_* - *_CPF: {{cpf}}_*

O seu contrato (*{{contrato}}*) foi selecionado para pagamento com um *DESCONTO ÚNICO!*

⏳ Durante *UMA HORA* você vai ter *_ISENÇÃO TOTAL_* dos juros de sua parcela em atraso. Por favor me informe uma das opções abaixo:

1️⃣ Quitação total de ~{{valor_com_juros}}~ no PIX por *{{quitacao}}*
2️⃣ Quitação pelo cartão de crédito em *{{cartao_quitacao}}* (podendo ser de terceiros)
3️⃣ Junção com *{{pct_juncao}} OFF* por *{{juncao}}*
4️⃣ Valor em atraso com *JUROS OFF* no PIX por *{{parcela_desconto}}*

*Qual opção de desconto você deseja?*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "pagamento-nao-identificado",
      name: "PAGAMENTO NÃO IDENTIFICADO",
      category: "Cobrança",
      description: "Aviso para mensalidade ainda não localizada.",
      body: `🚨 *PAGAMENTO NÃO IDENTIFICADO!* 🚨

*Olá, {{primeiro_nome}}!*
*Verificamos que o pagamento da sua mensalidade do contrato {{contrato}} ainda não foi identificado em nosso sistema.*

*Para te ajudar a regularizar sem juros e sem dor de cabeça, liberamos essas condições especiais:*

1️⃣ *Valor em atraso SEM JUROS via PIX – {{parcela_desconto}}*
2️⃣ *Junção (em atraso + próxima a vencer) com {{pct_juncao}} OFF – {{juncao}}*
3️⃣ *Quitação total com {{pct_quitacao}} OFF via PIX – {{quitacao}}*
4️⃣ *Quitação total no cartão de crédito em {{cartao_quitacao}} (inclusive de terceiros)*

💬 *Estamos aqui para te ajudar!*
⚡ *Qual opção funciona melhor pra você hoje?*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "ultimo-aviso",
      name: "ÚLTIMO AVISO: DESCONTO SÓ HOJE!",
      category: "Urgência",
      description: "Último aviso com as principais condições de pagamento.",
      body: `🚨 *ÚLTIMO AVISO: DESCONTO SÓ HOJE!*

Olá *{{primeiro_nome}}*, tudo bem?
*Protocolo: {{protocolo}}* – Seu contrato com a *{{empresa}}* está em atraso. Evite negativação!

Aproveite o desconto via PIX Automático HOJE:

1️⃣ *PIX Automático em {{pix_automatico_desconto_21x}} ({{pct_pix_automatico}} OFF)*
2️⃣ *Quitação à vista: {{quitacao}} ou {{cartao_quitacao}} ({{pct_quitacao}} OFF)*
3️⃣ *Junção (em atraso + a vencer): {{juncao}} ({{pct_juncao}} OFF)*
4️⃣ *Valor em atraso: {{parcela_desconto}}*

⚠️ *Confirma hoje? Após isso, perde o desconto!*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "negociacao-nao-concluida",
      name: "NEGOCIAÇÃO NÃO CONCLUÍDA – URGENTE",
      category: "Negociação",
      description: "Retomada de acordo sem pagamento identificado.",
      body: `⚠️ *NEGOCIAÇÃO NÃO CONCLUÍDA – URGENTE*

Protocolo: *{{protocolo}}*

*{{nome}}*, não identificamos pagamento da sua negociação com a *{{empresa}}*.

❗ A falta de regularização pode gerar:

Negativação do *CPF ({{cpf}})* nos órgãos de proteção ao crédito (SPC/Serasa)

Acréscimo de juros, multas contratuais e custas administrativas

Medidas de cobrança e possível ação judicial

⏰ Regularize ainda HOJE:
🔹 DIGITE 1 – Quitação total
🔹 DIGITE 2 – Parcelamento no cartão
🔹 DIGITE 3 – Parcelas vencidas + a vencer
🔹 DIGITE 4 – Apenas parcelas vencidas

📲 Envie o número da opção.
Sem resposta, o acordo poderá ser cancelado e as medidas iniciadas imediatamente.

💬*Estamos aqui para lhe ajudar,*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "pix-automatico",
      name: "CHEGA DE BOLETO! PIX AUTOMÁTICO É MAIS FÁCIL E AINDA TEM DESCONTO!",
      category: "Conversão",
      description: "Convite para migrar pagamentos ao PIX automático.",
      body: `*CHEGA DE BOLETO! PIX AUTOMÁTICO É MAIS FÁCIL E AINDA TEM DESCONTO!*

Oi, {{nome}}
Tudo bem?
Estou aqui para facilitar sua vida?
Com o PIX automático da *{{empresa}}*, você não precisa mais se preocupar com datas. O pagamento acontece todo mês de forma segura, rápida e sem complicações!

*E o melhor: migrando agora, você GANHA DESCONTO em todas as parcelas!*

*Confira suas condições especiais no contrato {{contrato}}:*

1️⃣ Quitar tudo com {{pct_quitacao}} OFF: *{{quitacao}}*
2️⃣ Pagar o valor em atraso (sem juros): *{{parcela_desconto}}*
3️⃣ Quitar no cartão: *{{cartao_quitacao}}* (podendo ser de terceiros)
4️⃣ Regularizar a junção: *{{juncao}}*
5️⃣ *Migrar pro PIX automático com {{pct_pix_automatico}} OFF: {{pix_automatico_desconto_21x}}*

*Escolha a opção que faz mais sentido pra você e me chama aqui! Vamos ativar sua condição especial ainda hoje!*
💬*Estamos aqui para lhe ajudar,*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "quitacao-cartao",
      name: "CONDIÇÃO IMPERDÍVEL PARA QUITAR NO CARTÃO!",
      category: "Cartão",
      description: "Condições com destaque para parcelamento no cartão.",
      body: `🎯 *CONDIÇÃO IMPERDÍVEL PARA QUITAR NO CARTÃO!*

*Olá, {{nome}},*
*Referente ao contrato {{contrato}} — CPF {{cpf}}.*

*Estamos oferecendo uma oportunidade com desconto exclusivo para você regularizar com facilidade e segurança — direto no cartão!*

1️⃣ *Valor em atraso SEM JUROS via PIX – {{parcela_desconto}}*
2️⃣ *Junção (em atraso + próxima a vencer) com {{pct_juncao}} OFF – {{juncao}}*
3️⃣ *Quitação total com {{pct_quitacao}} OFF via PIX – {{quitacao}}*
4️⃣ *Quitação total no cartão de crédito em {{cartao_quitacao}} (inclusive de terceiros)*

💬 *Estamos aqui para te ajudar!*
⚡ *Qual opção funciona melhor pra você hoje?*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "negativacao",
      name: "ÚLTIMO AVISO: NEGATIVAÇÃO AO CPF",
      category: "Negativação",
      description: "Condições para regularização antes de possíveis restrições.",
      body: `🚨 *ÚLTIMO AVISO: NEGATIVAÇÃO AO CPF {{cpf}}*

Olá *{{primeiro_nome}}*, tudo bem?
*Protocolo: {{protocolo}}* – Seu contrato com a *{{empresa}}* está em atraso. Evite negativação HOJE!

Aproveite o desconto e evite maiores transtornos em seu CPF:

1️⃣ Valor em atraso: *{{parcela_desconto}}*
2️⃣ Quitação à vista: *{{quitacao}} ou {{cartao_quitacao}} ({{pct_quitacao}} OFF)*
3️⃣ Junção (em atraso + a vencer): *{{juncao}} ({{pct_juncao}} OFF)*

⚠️ *Confirma hoje? Após isso, perde o desconto e o processo de negativação segue automaticamente.*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "cpf-negativado",
      name: "CPF NEGATIVADO – REGULARIZE PARA RETIRADA DA RESTRIÇÃO",
      category: "Negativação",
      description: "Mensagem destinada a contratos com restrição registrada.",
      body: `⚠️ *CPF NEGATIVADO – REGULARIZE PARA RETIRADA DA RESTRIÇÃO*

*⚠️INFORME IMPORTANTE: VERIFIQUE A SITUAÇÃO DO SEU CPF*

Oi, *{{primeiro_nome}}*!
Devido à falta de pagamento do contrato *{{contrato}}*, seu CPF foi encaminhado para o SPC/SERASA para ser negativado.
Sabemos que imprevistos acontecem. Queremos te ajudar a resolver o quanto antes:

1️⃣ Valor vencido via PIX: *{{parcela_desconto}}*
2️⃣ Junção das parcelas vencidas + à vencer com *{{pct_juncao}} OFF*: *{{juncao}}*
3️⃣ Quitação total com *{{pct_quitacao}} OFF*: *{{quitacao}}*
4️⃣ Parcelamento no cartão: *{{cartao_quitacao}}* (podendo ser de terceiros)

_Assim que o pagamento for confirmado, damos início à baixa da restrição junto aos órgãos de proteção ao crédito._

⚡*Qual melhor opção de pagamento para hoje?*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "protesto",
      name: "ATENÇÃO, EVITE O PROTESTO EM CARTÓRIO",
      category: "Protesto",
      description: "Última oportunidade de negociação antes de possível protesto.",
      body: `🔔 ATENÇÃO: EVITE O PROTESTO EM CARTÓRIO

Bom dia *{{nome}}*,

⚠️ Evite transtornos que poderão afetar seu CPF, incluindo o risco de protesto em cartório.

Como última oportunidade de negociação, conforme a Lei 13.140/15, temos as seguintes opções para que você regularize sua situação:

1️⃣ PIX do valor vencido com ISENÇÃO DE JUROS: {{parcela_desconto}}
2️⃣ PIX da junção (valor vencido + próxima parcela) com {{pct_juncao}} DE DESCONTO: {{juncao}}
3️⃣ Quitação à vista via PIX com {{pct_quitacao}} DE DESCONTO: {{quitacao}}
4️⃣ Parcelamento total no cartão: {{cartao_quitacao}} sem juros (pode ser em cartão de terceiros)

💬 Estamos aqui para ajudar.
⚡ Qual dessas opções é mais viável para você hoje?
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "saude",
      name: "Cuidamos de Quem Cuida – Confira as Condições de Regularização",
      category: "Segmentado",
      description: "Condição direcionada a profissionais da área da saúde.",
      body: `🌟 *Cuidamos de Quem Cuida – Confira as Condições de Regularização*

*Olá, {{nome}}!*
*Reconhecemos seu papel na saúde e oferecemos condições exclusivas para regularizar sua situação com tranquilidade.*
*Matrícula: {{contrato}}*

1️⃣ *Valor em atraso com isenção de juros 💰 Valor: {{parcela_desconto}}*

2️⃣ *Junção das parcelas em atraso + a vencer com {{pct_juncao}} de desconto 💰 Valor: {{juncao}}*

3️⃣ *Quitação total via PIX com {{pct_quitacao}} de desconto 💰 Valor: de {{valor_com_juros}} por {{quitacao}}*

4️⃣ *Parcelamento total no cartão (inclusive de terceiros) 💳 em até {{cartao_quitacao}}*

*Qualquer dúvida ou para aproveitar, estou à disposição por aqui!* 😊
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "educador",
      name: "COMUNICADO IMPORTANTE AOS PROFISSIONAIS DA EDUCAÇÃO",
      category: "Segmentado",
      description: "Regularização acadêmica para profissionais da educação.",
      body: `📣 *COMUNICADO IMPORTANTE AOS PROFISSIONAIS DA EDUCAÇÃO*

Olá, *{{nome}}*.

Identificamos uma pendência no contrato Nº *{{contrato}}*. Para evitar que isso gere bloqueios em seu histórico acadêmico ou profissional, disponibilizamos as seguintes formas de regularização:

1️⃣ Valor em atraso com *ISENÇÃO DE JUROS* – *{{parcela_desconto}}*
2️⃣ Junção das parcelas em atraso + à vencer com *{{pct_juncao}} OFF* – *{{juncao}}*
3️⃣ Quitação total com *{{pct_quitacao}} OFF* no PIX – *{{quitacao}}*
4️⃣ Parcelamento total da quitação em *{{cartao_quitacao}}* no cartão (podendo ser de terceiros)
5️⃣ Parcelamento plano anual em *{{cartao_anual}}* no cartão.

*Temos condições facilitadas. Como prefere seguir com o acerto?*
💬*Estamos aqui para lhe ajudar,*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "aniversario",
      name: "Feliz Aniversário! Você ganhou um PRESENTE EXCLUSIVO!",
      category: "Sazonal",
      description: "Condição comemorativa para aniversariantes.",
      body: `🎉 *Feliz Aniversário! Você ganhou um PRESENTE EXCLUSIVO!* 🎉

*{{nome}}* Olá,

Sabemos que este é um mês especial para você, e por isso preparamos condições incríveis de aniversário para ajudar na regularização do *contrato {{contrato}}* vinculado ao seu CPF.

🎁 *Veja seus PRESENTES deste mês:*

🔹 *DIGITE 1 – Quitação total com desconto via PIX: {{quitacao}}*
🔹 *DIGITE 2 – Parcelamento no Cartão de Crédito em até {{cartao_quitacao}} (inclusive de terceiros)*
🔹 *DIGITE 3 – Parcelas vencidas + a vencer: {{juncao}} (PIX ou cartão)*
🔹 *DIGITE 4 – Somente parcelas vencidas: {{parcela_desconto}} (PIX)*

📌 Se já realizou o pagamento, envie o comprovante por aqui mesmo.`,
    },
    {
      id: "cashback",
      name: "CASHBACK EXCLUSIVO!",
      category: "Sazonal",
      description: "Campanha de quitação com benefício de cashback.",
      body: `*CASHBACK EXCLUSIVO!*

Olá *{{nome}}*,
Quite hoje seu *contrato {{contrato}}* e ganhe cashback!
Está disponibilizado apenas hoje.
Quitando você ganha em *cashback 30% OFF* + até 3 meses grátis de acesso à plataforma.

Não fique de fora dessa, tempo limitado!

1️⃣ - Quero parcelar no cartão de Crédito em {{cartao_quitacao}} (podendo ser de terceiros)
2️⃣ - Irei regularizar a Junção (em atraso + a que vai vencer) por {{juncao}}
3️⃣ - Quero pagar somente o valor em atraso por {{parcela_desconto}}

💬*Estamos aqui para lhe ajudar,*
⚡*Qual melhor opção de pagamento para hoje?*
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "esquenta-black",
      name: "OPORTUNIDADE ESQUENTA DA BLACK! APROVEITE SEU DESCONTO HOJE",
      category: "Sazonal",
      description: "Campanha Black com condições completas de regularização.",
      body: `⚫🔥 *OPORTUNIDADE ESQUENTA DA BLACK! APROVEITE SEU DESCONTO HOJE* 🔥⚫

Olá *{{primeiro_nome}}*, protocolo *{{protocolo}}*.

A *{{empresa}}* liberou DESCONTOS EXCLUSIVOS nas suas parcelas para você aproveitar o Esquenta da Black!

1️⃣ *Pagamento do valor em atraso: {{parcela_desconto}}*
2️⃣ *Pagamento da junção (em atraso + próxima): {{juncao}}*
3️⃣ *Quitação via Pix com {{pct_quitacao}} OFF: {{quitacao}}*
4️⃣ *Quitação no cartão: {{cartao_quitacao}} (sem juros, podendo ser de terceiros)*
5️⃣ *Plano anual no cartão: {{cartao_anual}}*
6️⃣ *Já efetuei o pagamento, vou enviar o comprovante*

💬 Aproveite enquanto a condição está ativa! Qual opção você prefere?
📞 Atendimento: {{atendimento}}`,
    },
    {
      id: "sexta-oportunidade",
      name: "SEXTA DE OPORTUNIDADE!",
      category: "Sazonal",
      description: "Oferta de sexta-feira com juros zerados e parcelamento.",
      body: `💥 *Sexta de Oportunidade!* 💥

*Olá, {{primeiro_nome}}.*
*Hoje você tem condições especiais para quitar sua parcela:*
Contrato: *{{contrato}}*
✅ *Juros zerados*
✅ *Descontos exclusivos*

1️⃣ *Parcelar no cartão: {{cartao_quitacao}} (pode ser de terceiros)*
2️⃣ *Regularizar parcelas (em atraso + a vencer) com {{pct_juncao}} OFF: {{juncao}}*
3️⃣ *Pagar somente as parcelas em atraso com {{pct_atraso}} OFF: {{parcela_desconto}}*

📲 Responda com a melhor opção ou fale conosco. Só hoje!
📞 Atendimento: {{atendimento}}`,
    },
  ]);

  function normalizeHeader(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
  }

  function parseDelimited(text, delimiter) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (char === '"') {
        if (inQuotes && text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }
        continue;
      }

      if (!inQuotes && char === delimiter) {
        row.push(field.trim());
        field = "";
        continue;
      }

      if (!inQuotes && (char === "\n" || char === "\r")) {
        if (char === "\r" && text[index + 1] === "\n") index += 1;
        row.push(field.trim());
        field = "";
        if (row.some((cell) => cell !== "")) rows.push(row);
        row = [];
        continue;
      }

      field += char;
    }

    row.push(field.trim());
    if (row.some((cell) => cell !== "")) rows.push(row);
    return rows;
  }

  function detectDelimiter(text) {
    const sample = text.slice(0, 40000);
    const candidates = ["|", ";", "\t", ","];
    let winner = "|";
    let bestScore = 0;

    for (const delimiter of candidates) {
      const parsed = parseDelimited(sample, delimiter).slice(0, 5);
      if (!parsed.length) continue;
      const widths = parsed.map((row) => row.length);
      const consistent = widths.filter((width) => width === widths[0]).length;
      const score = Math.min(...widths) * 10 + consistent;
      if (score > bestScore) {
        bestScore = score;
        winner = delimiter;
      }
    }

    return winner;
  }

  function decodeBytes(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    try {
      return {
        text: new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, ""),
        encoding: "UTF-8",
      };
    } catch {
      return {
        text: new TextDecoder("windows-1252").decode(bytes).replace(/^\uFEFF/, ""),
        encoding: "Windows-1252",
      };
    }
  }

  function parseMailing(input) {
    const decoded = typeof input === "string" ? { text: input, encoding: "Texto" } : decodeBytes(input);
    const delimiter = detectDelimiter(decoded.text);
    const parsed = parseDelimited(decoded.text, delimiter);
    if (parsed.length < 2) throw new Error("O arquivo não contém linhas de mailing suficientes.");

    if (isReport245Rows(parsed)) {
      return {
        ...parseReport245(parsed),
        delimiter,
        encoding: decoded.encoding,
      };
    }

    const headers = parsed[0].map((header) => header.replace(/^\uFEFF/, "").trim());
    const normalizedHeaders = headers.map(normalizeHeader);
    const records = parsed.slice(1)
      .filter((row) => row.some((cell) => cell !== ""))
      .map((row, rowIndex) => {
        const values = {};
        const normalized = {};
        headers.forEach((header, columnIndex) => {
          const value = row[columnIndex] ?? "";
          values[header] = value;
          if (!(normalizedHeaders[columnIndex] in normalized)) {
            normalized[normalizedHeaders[columnIndex]] = value;
          }
        });
        return { rowNumber: rowIndex + 2, values, normalized };
      });

    const required = ["NOME", "CONTRATOS", "VALOR", "VALORABERTO", "VALORATUALIZADO"];
    const missingHeaders = required.filter((header) => !normalizedHeaders.includes(header));

    // Mailing com as colunas de valor É o relatório 247 — a campanha de
    // desconto. O arquivo real vem em .csv separado por pipe e em Windows-1252,
    // e os dois já são detectados acima. Sem as colunas de valor continua sendo
    // um CSV de contatos qualquer.
    const ehRelatorio247 = temColunasFinanceiras(headers);

    return {
      headers,
      records,
      delimiter,
      encoding: decoded.encoding,
      missingHeaders,
      ...(ehRelatorio247
        ? { sourceType: "report-247", reportCode: "247", campaignPurpose: "desconto", financialDataAvailable: true }
        : {}),
    };
  }

  /**
   * Cabeçalho do relatório 245 — o arquivo .xls de ligações.
   *
   * Conferido contra o arquivo real da operação (31/07/2026), cujas colunas são
   * CodGrupo, Grupo, SubGrupo, Usuário, Dt.Ult.Ligação, ..., Dt.Pagamento,
   * Cód.Cliente, Cliente, ..., Nr.Documento, Empresa, Valor Aberto, ...,
   * DDD 1, Telefone 1, ...
   *
   * ATENÇÃO: o 245 TEM colunas de valor. Ele não é um cadastro "sem valores" —
   * é a campanha preventiva, que IGNORA os valores que o arquivo traz. Houve
   * um detector que exigia a AUSÊNCIA de colunas financeiras para reconhecer o
   * 245; nenhum arquivo real batia com ele, e o 245 de verdade caía no parser
   * de cobrança e saía com desconto calculado em cima de valor zerado.
   */
  const REPORT_245_REQUIRED_HEADERS = Object.freeze([
    "GRUPO",
    "USUARIO",
    "DTPAGAMENTO",
    "CODCLIENTE",
    "CLIENTE",
    "NRDOCUMENTO",
    "EMPRESA",
    "VALORABERTO",
    "DDD1",
    "TELEFONE1",
  ]);

  /**
   * Colunas de valor do mailing 247 (.csv). A presença delas é o que separa o
   * 247 — campanha COM valores — de um CSV de contatos qualquer.
   */
  const REPORT_247_FINANCIAL_HEADERS = Object.freeze([
    "VALORABERTO",
    "VALORATUALIZADO",
  ]);

  function findReport245HeaderRow(rows) {
    const limit = Math.min(Array.isArray(rows) ? rows.length : 0, 20);
    for (let rowIndex = 0; rowIndex < limit; rowIndex += 1) {
      const normalized = (rows[rowIndex] || []).map(normalizeHeader);
      if (REPORT_245_REQUIRED_HEADERS.every((header) => normalized.includes(header))) {
        return rowIndex;
      }
    }
    return -1;
  }

  function isReport245Rows(rows) {
    return findReport245HeaderRow(rows) >= 0;
  }

  /** O mailing traz as colunas de valor do 247? */
  function temColunasFinanceiras(headers) {
    const conjunto = new Set((headers || []).map(normalizeHeader));
    return REPORT_247_FINANCIAL_HEADERS.every((header) => conjunto.has(header));
  }

  function combineReportPhone(ddd, number) {
    const dddDigits = String(ddd ?? "").replace(/\D/g, "");
    const numberDigits = String(number ?? "").replace(/\D/g, "");
    if (!numberDigits) return "";
    if (numberDigits.length >= 10) return numberDigits;
    return `${dddDigits}${numberDigits}`;
  }

  /**
   * Motivo para tirar a linha da campanha, ou null se ela fica.
   *
   * Compartilhada pelos DOIS relatórios. Antes vivia só dentro do de cobrança,
   * e por isso o cadastral (245) saía sem filtro nenhum: mandava mensagem para
   * Manutenção, Marília-COFEN, Jornada e para quem já tinha pagado.
   *
   * Coluna ausente não exclui ninguém: `reportValue` devolve string vazia e a
   * regra correspondente não dispara. É o que faz a função servir aos dois
   * layouts sem exigir que o cadastral tenha todas as colunas do de cobrança.
   */
  function motivoExclusao(reportValue) {
    const group = normalizeHeader(reportValue("Grupo"));
    const user = normalizeHeader(reportValue("Usuário"));
    const paymentDate = reportValue("Dt.Pagamento");

    if (group.includes("MANUTENCAO")) {
      return { statKey: "maintenance", reasonCode: "maintenance", reason: "Setor Manutenção" };
    }
    if (group.includes("MARILIA") && group.includes("COFEN")) {
      return { statKey: "cofen", reasonCode: "cofen", reason: "Setor Marília - COFEN" };
    }
    if (group.includes("JORNADA")) {
      return { statKey: "jornada", reasonCode: "jornada", reason: "Setor Jornada" };
    }
    if (group === "COBRANCAGERAL" && user !== "PAGUEPLAY") {
      return {
        statKey: "generalUsers",
        reasonCode: "general-user",
        reason: "Cobrança Geral: usuário diferente de Pagueplay",
      };
    }
    if (paymentDate !== "") {
      return { statKey: "paid", reasonCode: "paid", reason: "Data de pagamento preenchida" };
    }

    const clientName = reportValue("Cliente");
    const contract = reportValue("Nr.Documento");
    if (!clientName || !contract) {
      const missing = [!clientName ? "cliente" : "", !contract ? "contrato" : ""].filter(Boolean).join(" e ");
      return {
        statKey: "invalid",
        reasonCode: "invalid-registration",
        reason: `Cadastro incompleto: ${missing} ausente${missing.includes(" e ") ? "s" : ""}`,
      };
    }

    return null;
  }

  function estatisticasVazias() {
    return {
      total: 0, included: 0, removed: 0,
      maintenance: 0, cofen: 0, jornada: 0, generalUsers: 0, paid: 0, invalid: 0,
    };
  }

  /**
   * Relatório 245 (.xls) — a campanha PREVENTIVA.
   *
   * O arquivo traz Valor Aberto, Valor Original e Valor Recebido, mas a
   * campanha preventiva IGNORA tudo isso: ela só avisa o cliente sobre o
   * contrato. Por isso os campos financeiros saem vazios e o registro nasce
   * com `financialDataAvailable: false` — que é o que impede a tela de
   * oferecer uma mensagem de desconto e mandar "R$ 0,00" para o cliente.
   */
  function parseReport245(rows) {
    const headerRowIndex = findReport245HeaderRow(rows);
    if (headerRowIndex < 0) {
      throw new Error("Este Excel não tem as colunas esperadas do relatório 245.");
    }

    const originalHeaders = (rows[headerRowIndex] || []).map((header) => String(header ?? "").trim());
    const headerIndexes = new Map();
    originalHeaders.forEach((header, index) => {
      const normalized = normalizeHeader(header);
      if (normalized && !headerIndexes.has(normalized)) headerIndexes.set(normalized, index);
    });

    const reportValue = (row, header) => {
      const index = headerIndexes.get(normalizeHeader(header));
      return index === undefined ? "" : String(row[index] ?? "").trim();
    };

    // O primeiro dos nomes que o arquivo tiver. Para os dados do cliente que a
    // mensagem pode citar (cidade, endereço…), que cada exportação chama de um
    // jeito.
    const firstReportValue = (row, names) => {
      for (const name of names) {
        const value = reportValue(row, name);
        if (value !== "") return value;
      }
      return "";
    };

    const headers = [
      "Código", "Nome", "CPF", "Contratos", "Parcelas em atraso", "Protesto",
      "Valor", "Valor Aberto", "Valor Atualizado", "Tp. Venda", "1", "2",
      "Whats Titular", "Aniversariante", "Operador",
      ...MAILING_FIELDS.map((field) => field.header),
    ];
    const stats = estatisticasVazias();
    const records = [];
    const excludedRecords = [];

    const excludeRecord = (row, rowNumber, statKey, reasonCode, reason) => {
      const originalRow = originalHeaders.map((_, index) => row[index] ?? "");
      const originalValues = {};
      originalHeaders.forEach((header, index) => {
        const key = header || `COLUNA_${index + 1}`;
        originalValues[key] = originalRow[index];
      });
      excludedRecords.push({
        rowNumber,
        reasonCode,
        reason,
        originalValues,
        originalRow,
      });
      stats[statKey] += 1;
      stats.removed += 1;
    };

    rows.slice(headerRowIndex + 1).forEach((row, relativeIndex) => {
      if (!(row || []).some((cell) => String(cell ?? "").trim() !== "")) return;
      stats.total += 1;
      const rowNumber = headerRowIndex + relativeIndex + 2;

      const motivo = motivoExclusao((header) => reportValue(row, header));
      if (motivo) {
        excludeRecord(row, rowNumber, motivo.statKey, motivo.reasonCode, motivo.reason);
        return;
      }

      const clientName = reportValue(row, "Cliente");
      const contract = reportValue(row, "Nr.Documento");
      const phone = combineReportPhone(reportValue(row, "DDD 1"), reportValue(row, "Telefone 1"));
      // O «Fone 2» da campanha: o primeiro dos outros números (DDD 2..5 +
      // Telefone 2..5) que seja telefone de verdade e diferente do primeiro.
      const phone2 = [2, 3, 4, 5]
        .map((n) => combineReportPhone(reportValue(row, `DDD ${n}`), reportValue(row, `Telefone ${n}`)))
        .find((p) => isValidPhone(p) && phoneForWhatsApp(p) !== phoneForWhatsApp(phone)) || "";
      // Só o que o preventivo usa: nome, contrato, empresa e WhatsApp. Os
      // valores do arquivo ficam de fora — a campanha não fala de dinheiro.
      const values = {
        "Código": reportValue(row, "Cód.Cliente"),
        "Nome": clientName,
        "CPF": "",
        "Contratos": contract,
        "Parcelas em atraso": "",
        "Protesto": "",
        "Valor": "",
        "Valor Aberto": "",
        "Valor Atualizado": "",
        "Tp. Venda": reportValue(row, "Empresa"),
        "1": phone,
        "2": phone2,
        "Whats Titular": phone,
        "Aniversariante": "",
        "Operador": "",
        // O «Atraso» do 245 é o tempo de atraso, em dias.
        ...Object.fromEntries(MAILING_FIELDS.map((field) => [field.header, firstReportValue(row, field.names)])),
      };
      const normalized = {};
      headers.forEach((header) => {
        normalized[normalizeHeader(header)] = values[header];
      });
      records.push({
        rowNumber,
        values,
        normalized,
        sourceType: "report-245",
        financialDataAvailable: false,
        // Só para a coluna VALOR EM ABERTO do Excel (21/10/2026). Fica fora de
        // `values` de propósito: a mensagem do preventivo continua sem valores.
        openValueFile: reportValue(row, "Valor Aberto"),
      });
      stats.included += 1;
    });

    if (!records.length) {
      throw new Error("Nenhum cliente ficou disponível depois dos filtros automáticos.");
    }

    return {
      headers,
      originalHeaders,
      records,
      delimiter: null,
      encoding: "Excel",
      missingHeaders: [],
      sourceType: "report-245",
      reportCode: "245",
      // Campanha PREVENTIVA: é isto que faz a tela escolher a mensagem de
      // preventivo sozinha e travar as que usam valores.
      campaignPurpose: "preventivo",
      financialDataAvailable: false,
      filterStats: stats,
      excludedRecords,
    };
  }

  function cleanValue(value) {
    const text = String(value ?? "").trim();
    return /^(NULL|N\/A|NA|NULO)$/i.test(text) ? "" : text;
  }

  // Os nomes de coluna que o código pede são poucos e fixos: normalizados uma
  // vez (15/10/2026), e não a cada campo de cada cliente.
  const CABECALHO_NORMALIZADO = new Map();
  function headerKey(name) {
    let key = CABECALHO_NORMALIZADO.get(name);
    if (key === undefined) {
      key = normalizeHeader(name);
      CABECALHO_NORMALIZADO.set(name, key);
    }
    return key;
  }

  function getField(record, ...names) {
    for (const name of names) {
      const value = cleanValue(record.normalized[headerKey(name)]);
      if (value !== "") return value;
    }
    return "";
  }

  /*
   * A coluna de cada dado do mailing, achada pelo pedaço do nome. Todos os
   * clientes de um arquivo têm as mesmas colunas: a busca roda uma vez por
   * arquivo (pela assinatura das colunas), não uma vez por cliente.
   */
  const COLUNA_DO_CAMPO = new Map();
  function fuzzyMailingKey(record, field, signature) {
    let porCampo = COLUNA_DO_CAMPO.get(signature);
    if (!porCampo) {
      if (COLUNA_DO_CAMPO.size > 20) COLUNA_DO_CAMPO.clear();
      porCampo = new Map();
      COLUNA_DO_CAMPO.set(signature, porCampo);
    }
    if (!porCampo.has(field.key)) {
      const key = Object.keys(record.normalized).find((k) =>
        field.partials.some((p) => k.includes(p)) && !field.excludes.some((x) => k.includes(x)));
      porCampo.set(field.key, key ?? null);
    }
    return porCampo.get(field.key);
  }

  function formatOverdueTime(value) {
    const match = /^(\d+)(?:[.,]0+)?$/.exec(value);
    if (!match) return value;
    const days = Number(match[1]);
    return `${days} ${days === 1 ? "dia" : "dias"}`;
  }

  /** Os dados do mailing de um cliente: {endereco, cidade, …}, vazio se a coluna faltar. */
  function mailingFieldsFor(record) {
    const signature = Object.keys(record.normalized || {}).join("|");
    return Object.fromEntries(MAILING_FIELDS.map((field) => {
      let value = getField(record, ...field.names);
      if (!value) {
        const key = fuzzyMailingKey(record, field, signature);
        value = key ? cleanValue(record.normalized[key]) : "";
      }
      if (field.key === "tempo_atraso") value = formatOverdueTime(value);
      if (field.key === "nome_avalista") value = titleCase(value);
      // Como o {{cpf}}: o CPF inteiro do avalista não sai do navegador.
      if (field.key === "cpf_avalista") value = maskCpf(value);
      return [field.key, value];
    }));
  }

  function parseNumber(value) {
    let text = cleanValue(value).replace(/R\$/gi, "").replace(/\s/g, "");
    if (!text) return 0;
    text = text.replace(/[^0-9,.-]/g, "");

    const comma = text.lastIndexOf(",");
    const dot = text.lastIndexOf(".");
    if (comma >= 0 && dot >= 0) {
      if (comma > dot) text = text.replace(/\./g, "").replace(",", ".");
      else text = text.replace(/,/g, "");
    } else if (comma >= 0) {
      text = text.replace(/\./g, "").replace(",", ".");
    } else if ((text.match(/\./g) || []).length > 1) {
      const pieces = text.split(".");
      const decimal = pieces.at(-1).length <= 2 ? `.${pieces.pop()}` : "";
      text = pieces.join("") + decimal;
    }

    const number = Number.parseFloat(text);
    return Number.isFinite(number) ? number : 0;
  }

  function parseNumberStrict(value, options = {}) {
    const raw = cleanValue(value);
    const allowEmpty = options.allowEmpty === true;
    if (!raw) {
      return { value: 0, valid: allowEmpty, empty: true, reason: allowEmpty ? "" : "empty" };
    }

    let text = raw.replace(/\u00A0/g, " ").trim();
    if (options.allowCurrency !== false) text = text.replace(/^R\$\s*/i, "");
    text = text.replace(/\s+/g, "");

    const numericShape = /^[+-]?(?:\d+(?:[.,]\d+)*|[.,]\d+)$/;
    if (!numericShape.test(text) || /[.,]{2}/.test(text)) {
      return { value: 0, valid: false, empty: false, reason: "format" };
    }

    const unsigned = text.replace(/^[+-]/, "");
    const commaCount = (unsigned.match(/,/g) || []).length;
    const dotCount = (unsigned.match(/\./g) || []).length;
    let normalizedText = text;
    if (commaCount > 0 && dotCount > 0) {
      const decimalSeparator = unsigned.lastIndexOf(",") > unsigned.lastIndexOf(".") ? "," : ".";
      const groupingSeparator = decimalSeparator === "," ? "." : ",";
      const decimalCount = decimalSeparator === "," ? commaCount : dotCount;
      const [integerPart, decimalPart, ...extraParts] = unsigned.split(decimalSeparator);
      const groups = integerPart.split(groupingSeparator);
      const validGroups = groups.length === 1
        || (/^\d{1,3}$/.test(groups[0]) && groups.slice(1).every((group) => /^\d{3}$/.test(group)));
      if (decimalCount !== 1 || extraParts.length || !decimalPart || !validGroups) {
        return { value: 0, valid: false, empty: false, reason: "format" };
      }
      normalizedText = text.split(groupingSeparator).join("").replace(decimalSeparator, ".");
    } else {
      const separator = commaCount ? "," : dotCount ? "." : "";
      const separatorCount = commaCount + dotCount;
      if (separator && separatorCount > 1) {
        const groups = unsigned.split(separator);
        if (!/^\d{1,3}$/.test(groups[0]) || !groups.slice(1).every((group) => /^\d{3}$/.test(group))) {
          return { value: 0, valid: false, empty: false, reason: "format" };
        }
        normalizedText = text.split(separator).join("");
      } else if (separator === ",") {
        normalizedText = text.replace(",", ".");
      }
    }

    const number = Number(normalizedText);
    if (!Number.isFinite(number)) {
      return { value: 0, valid: false, empty: false, reason: "format" };
    }
    if (options.integer === true && !Number.isInteger(number)) {
      return { value: number, valid: false, empty: false, reason: "integer" };
    }
    if (Number.isFinite(options.min) && number < options.min) {
      return { value: number, valid: false, empty: false, reason: "range" };
    }
    if (Number.isFinite(options.max) && number > options.max) {
      return { value: number, valid: false, empty: false, reason: "range" };
    }
    if (Number.isFinite(options.minExclusive) && number <= options.minExclusive) {
      return { value: number, valid: false, empty: false, reason: "range" };
    }
    return { value: number, valid: true, empty: false, reason: "" };
  }

  function percentToRate(value) {
    const number = parseNumber(value);
    return number / 100;
  }

  function roundUp(value) {
    return Number.isFinite(value) && value > 0 ? Math.ceil(value - Number.EPSILON) : 0;
  }

  // O Tp. Venda (normalizado) → a empresa que a mensagem cita.
  const EMPRESA_DO_TIPO_VENDA = new Map([
    ["PRO", "Bookplay"], ["TEC", "Bookplay"], ["BOOKPLAY", "Bookplay"],
    ["PEC", "Faculdade Bookplay"], ["FACULDADEBOOKPLAY", "Faculdade Bookplay"],
    ["COLECAO", "Mundial Editora"], ["OUTROS", "Mundial Editora"], ["EDITBRASIL", "Mundial Editora"],
    ["MUNDIALEDITORA", "Mundial Editora"],
    ["PAGUEPLAY", "Pagueplay"],
  ]);

  function mapCompany(saleType) {
    return EMPRESA_DO_TIPO_VENDA.get(normalizeHeader(saleType)) ?? (cleanValue(saleType) || "Bookplay");
  }

  /**
   * O Tp. Venda é um dos códigos conhecidos? Código desconhecido sai cru na
   * mensagem («A *BOOK* liberou…») e com o 0800 da Bookplay (25/10/2026).
   */
  function companyRecognized(saleType) {
    return EMPRESA_DO_TIPO_VENDA.has(normalizeHeader(saleType));
  }

  // O 0800 de atendimento é o da empresa do cliente. Empresa fora desta lista
  // cai no da Bookplay, que também é a empresa padrão de `mapCompany`.
  const SUPPORT_PHONES = Object.freeze({
    "Mundial Editora": "0800 779 4000",
    "Faculdade Bookplay": "0800 777 2020",
    "Bookplay": "0800 779 6000",
  });

  function supportPhoneFor(company) {
    return SUPPORT_PHONES[company] || SUPPORT_PHONES.Bookplay;
  }

  // Mensagem salva com um destes 0800 escrito à mão (modelo padrão editado ou
  // mensagem adicionada) passa a usar o da empresa de cada cliente.
  function withCompanySupportPhone(template) {
    return String(template ?? "").replace(/0800[\s.-]?77[79][\s.-]?(?:2020|4000|6000)/g, "{{atendimento}}");
  }

  /**
   * O CPF com só os 5 últimos dígitos: «xxx.xxx.789-00» (Cleber, 19/10/2026).
   *
   * Os ÚLTIMOS, e não os primeiros, de propósito: o mascaramento comum (gov.br e
   * cia.) mostra os dígitos do meio, «***.456.789-**». Quem juntasse esse com os
   * primeiros teria 9 dígitos, e os 2 verificadores saem deles: o CPF inteiro.
   * Os 5 últimos são 3 dígitos mais os 2 verificadores — não completam.
   *
   * «x», e não «*»: no WhatsApp o asterisco liga o negrito, e as mensagens
   * prontas já escrevem «*_CPF: {{cpf}}_*» — com «***» a formatação quebrava.
   *
   * Documento que não tem 11 dígitos (CNPJ, número torto) vira «xxx» com os 5
   * últimos. Vazio continua vazio.
   */
  function maskCpf(value) {
    const d = String(value ?? "").replace(/\D/g, "");
    if (!d) return "";
    if (d.length === 11) return `xxx.xxx.${d.slice(6, 9)}-${d.slice(9)}`;
    return `xxx${d.slice(-5)}`;
  }

  function titleCase(value) {
    return String(value ?? "")
      .toLocaleLowerCase("pt-BR")
      .replace(/(^|[\s'-])\p{L}/gu, (letter) => letter.toLocaleUpperCase("pt-BR"));
  }

  function firstName(value) {
    return titleCase(cleanValue(value).split(/\s+/)[0] || "cliente");
  }

  function formatOperator(value) {
    const cleaned = cleanValue(value)
      .replace(/[_\.@-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return cleaned ? titleCase(cleaned) : "";
  }

  function phoneDigits(value) {
    return cleanValue(value).replace(/\D/g, "");
  }

  function isValidPhone(value) {
    const digits = phoneDigits(value);
    return digits.length === 10 || digits.length === 11 || digits.length === 12 || digits.length === 13;
  }

  function phoneForWhatsApp(value) {
    const digits = phoneDigits(value);
    if (digits.length === 10 || digits.length === 11) return `55${digits}`;
    return digits;
  }

  // Sempre com centavos: «R$ 100,00» (Cleber, 13/10/2026). Os valores já
  // chegam arredondados para cima em reais inteiros (`roundUp`), então na
  // prática os centavos saem ,00.
  //
  // Os formatadores são criados UMA vez (15/10/2026). Eram criados a cada
  // valor — 15 por cliente — e montar uma campanha de 10 mil clientes levava
  // 4 s, refeitos a cada percentual digitado. O texto que sai é o mesmo.
  const FORMATO_REAIS = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const FORMATO_PERCENTUAL = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

  function formatCurrency(value) {
    if (value === null || value === undefined || value === "") return "";
    const number = Number(value);
    if (!Number.isFinite(number)) return "";
    return FORMATO_REAIS.format(number);
  }

  function formatPercent(value) {
    const number = parseNumber(value);
    return `${FORMATO_PERCENTUAL.format(number)}%`;
  }

  /**
   * A parcela de NOTA do contrato (27/11/2026), que é a próxima a vencer da
   * junção. O 247 não traz o valor de cada parcela: só a soma das atrasadas
   * («Valor»), quantas são e o «Valor Aberto» (atrasadas + a vencer, sem juros).
   *
   * - Sem parcela parcial: Valor ÷ atrasadas é a parcela, e o que falta vencer
   *   (Aberto − Valor) é um número inteiro dessas parcelas.
   * - Com UMA atrasada paga em parte (ficou R$ 28 de uma de R$ 168): a parcela
   *   é o valor que deixa as outras atrasadas cheias, a parcial entre 0 e uma
   *   parcela, e o que falta vencer num número inteiro de parcelas. Se mais de
   *   um valor serve, fica o único em reais inteiros.
   *
   * Tudo em centavos. `parcela` em reais, `null` quando a conta não fecha com
   * um valor só (a campanha pede revisão). `aVencer`: se ainda há parcela a
   * vencer — sem nenhuma, a junção é só das atrasadas. Sem nada a vencer, a
   * parcela só se acha se as atrasadas forem todas iguais (Valor ÷ atrasadas
   * exato).
   *
   * Também é a «1 parcela» do plano anual, da {{uma_parcela_desconto}} e do
   * Pix/Cartão só na parcela (27/11/2026).
   */
  const LIMITE_PARCELAS_A_VENCER = 600;
  const JUNCAO_SEM_PARCELA_DE_NOTA =
    "Junção: o valor de nota da parcela não fecha com o Valor e o Valor Aberto — confira a junção";
  const PARCELA_SEM_VALOR_DE_NOTA =
    "Parcela: o valor de nota não fecha com o Valor e o Valor Aberto — confira a parcela e o plano anual";

  function parcelaDeNota(overdueCount, value, openValue) {
    const n = overdueCount;
    const vc = Math.round((value || 0) * 100);
    const fc = Math.round((openValue || 0) * 100) - vc;
    if (!(n > 0) || vc <= 0) return { parcela: null, aVencer: fc > 0 };
    if (fc <= 0) return { parcela: vc % n === 0 ? vc / n / 100 : null, aVencer: false };
    if (vc % n === 0 && fc % (vc / n) === 0) return { parcela: vc / n / 100, aVencer: true };

    // p < vc ÷ (n − 1) (a parcial sobra > 0) e p > vc ÷ n (a parcial < p),
    // com p = fc ÷ F parcelas a vencer.
    const fMin = n > 1 ? Math.floor((fc * (n - 1)) / vc) + 1 : 1;
    const fMax = Math.min(Math.ceil((fc * n) / vc) - 1, LIMITE_PARCELAS_A_VENCER);
    const candidatos = [];
    for (let f = Math.max(fMin, 1); f <= fMax; f += 1) {
      if (fc % f !== 0) continue;
      const p = fc / f;
      const parcial = vc - (n - 1) * p;
      if (parcial > 0 && parcial < p) candidatos.push(p);
    }
    const emReais = candidatos.filter((p) => p % 100 === 0);
    const unico = candidatos.length === 1 ? candidatos[0] : (emReais.length === 1 ? emReais[0] : null);
    return { parcela: unico === null ? null : unico / 100, aVencer: true };
  }

  /**
   * A parcela ORIGINAL que o 247 traz (02/12/2026). O relatório tem duas
   * colunas de nome que muda todo mês, «MM/AAAA (mês anterior)» e «MM/AAAA
   * (mês atual)», com o valor cheio da parcela daquele mês — 0 quando o mês
   * não tem parcela. Conferido no 247 de out/2026: 18 atrasadas somando 4.432
   * (média 246,22) traziam 249, a parcela que se repete. A edição da campanha
   * guarda esse valor na `base` e o devolve como «Parcela original».
   *
   * Fica o maior dos dois meses (um deles pode não ter parcela). `null` quando
   * o arquivo não traz as colunas ou as duas vêm zeradas: aí a parcela é
   * deduzida do Valor e do Valor Aberto (`parcelaDeNota`).
   */
  const COLUNA_PARCELA_DO_MES = /MES(?:ANTERIOR|ATUAL)$/;
  const COLUNA_PARCELA_ORIGINAL = "PARCELAORIGINAL";

  function parcelaDoRelatorio(record) {
    const normalized = record?.normalized || {};
    let maior = 0;
    for (const [chave, bruto] of Object.entries(normalized)) {
      if (chave !== COLUNA_PARCELA_ORIGINAL && !COLUNA_PARCELA_DO_MES.test(chave)) continue;
      const lido = parseNumberStrict(bruto, { allowEmpty: true, min: 0 });
      if (lido.valid && lido.value > maior) maior = lido.value;
    }
    return maior > 0 ? Math.round(maior * 100) / 100 : null;
  }

  function deriveRecord(record, discounts = DEFAULT_DISCOUNTS) {
    const financialDataAvailable = record?.financialDataAvailable !== false
      && record?.sourceType !== "report-245";
    const name = getField(record, "Nome");
    const cpf = getField(record, "CPF");
    const contract = getField(record, "Contratos", "Contrato");
    const parsedOverdueCount = parseNumberStrict(
      getField(record, "Parcelas em atraso", "Parcela em atraso"),
      { integer: true, minExclusive: 0 },
    );
    const parsedProtest = parseNumberStrict(getField(record, "Protesto"), {
      allowEmpty: true,
      integer: true,
      min: 0,
    });
    const parsedValue = parseNumberStrict(getField(record, "Valor"), { minExclusive: 0 });
    const parsedOpenValue = parseNumberStrict(getField(record, "Valor Aberto"), { minExclusive: 0 });
    const parsedUpdatedValue = parseNumberStrict(getField(record, "Valor Atualizado"), { minExclusive: 0 });
    const overdueCount = financialDataAvailable
      ? (parsedOverdueCount.valid ? parsedOverdueCount.value : 0)
      : null;
    const protest = financialDataAvailable
      ? (parsedProtest.valid ? parsedProtest.value : 0)
      : null;
    const value = financialDataAvailable ? (parsedValue.valid ? parsedValue.value : 0) : null;
    const openValue = financialDataAvailable ? (parsedOpenValue.valid ? parsedOpenValue.value : 0) : null;
    // O valor em aberto que vai para a coluna do Excel: o do arquivo, inclusive
    // no 245 (que não usa valores na mensagem). `null` = o arquivo não traz.
    const parsedOpenValueFile = financialDataAvailable
      ? parsedOpenValue
      : parseNumberStrict(record?.openValueFile, { minExclusive: 0 });
    const openValueFile = parsedOpenValueFile.valid ? parsedOpenValueFile.value : null;
    const updatedValue = financialDataAvailable ? (parsedUpdatedValue.valid ? parsedUpdatedValue.value : 0) : null;
    const saleType = getField(record, "Tp. Venda", "Tipo Venda");
    const whats = getField(record, "Whats Titular");
    const phone1 = getField(record, "1");
    const phone2 = getField(record, "2");
    const contact = [whats, phone1, phone2].find(isValidPhone) || whats || phone1 || phone2;
    // O segundo número: o próximo válido que não seja o mesmo do principal.
    const secondPhone = [whats, phone1, phone2]
      .find((p) => isValidPhone(p) && phoneForWhatsApp(p) !== phoneForWhatsApp(contact)) || "";

    const discountFields = {
      overdue: { label: "Desconto da parcela", value: discounts.overdue },
      settlement: { label: "Desconto da quitação", value: discounts.settlement },
      interest: { label: "Desconto dos juros", value: discounts.interest },
      bundle: { label: "Desconto da junção", value: discounts.bundle },
      annual: { label: "Desconto do plano anual", value: discounts.annual },
      pix_automatico: {
        label: "Desconto do Pix Automático",
        value: discounts.pix_automatico ?? DEFAULT_DISCOUNTS.pix_automatico,
      },
      cartao_recorrente: {
        label: "Desconto do Cartão Recorrente",
        value: discounts.cartao_recorrente ?? DEFAULT_DISCOUNTS.cartao_recorrente,
      },
    };
    const parsedDiscounts = Object.fromEntries(
      Object.entries(discountFields).map(([key, field]) => [
        key,
        parseNumberStrict(field.value, { min: 0, max: 100, allowCurrency: false }),
      ]),
    );
    const rates = Object.fromEntries(
      Object.entries(parsedDiscounts).map(([key, parsed]) => [key, parsed.valid ? parsed.value / 100 : 0]),
    );

    const overdueDiscounted = financialDataAvailable ? roundUp(value * (1 - rates.overdue)) : null;
    const settlement = financialDataAvailable ? roundUp(openValue * (1 - rates.settlement)) : null;
    const valueWithInterest = financialDataAvailable ? roundUp(updatedValue * (1 - rates.interest)) : null;
    const installmentValue = financialDataAvailable && overdueCount > 0 ? value / overdueCount : null;
    // Junção (02/12/2026, regra do usuário para todos): cada atrasada + a
    // próxima pela parcela ORIGINAL cheia — a que se repete no contrato —, e o
    // % sobre o total. A atrasada paga em parte entra cheia, não pelo que
    // sobrou (NR 12910007: 2 × 189, não 94,50 + 189). Sempre o valor original:
    // o Valor Atualizado (com juros) não entra. Parcela de nota que não fecha:
    // a média, como antes, e o cliente sai para revisar se a mensagem citar a
    // junção.
    // A parcela vem do relatório quando ele traz (02/12/2026); deduzida só
    // quando não traz, ou quando o valor do relatório não cabe nas atrasadas
    // (Valor maior que atrasadas × parcela).
    const reportInstallment = financialDataAvailable ? parcelaDoRelatorio(record) : null;
    const reportInstallmentFits = reportInstallment !== null && overdueCount > 0
      && Math.round(value * 100) <= overdueCount * Math.round(reportInstallment * 100);
    const nota = financialDataAvailable && overdueCount > 0
      ? (reportInstallmentFits
        ? { parcela: reportInstallment, aVencer: Math.round((openValue - value) * 100) > 0 }
        : parcelaDeNota(overdueCount, value, openValue))
      : null;
    // A «1 parcela» das outras contas (27/11/2026): a de nota, e a média
    // quando não deu para achar (o cliente sai para revisar, se a mensagem citar).
    const noteValue = nota ? (nota.parcela ?? installmentValue) : null;
    const bundleNext = nota ? (nota.aVencer ? noteValue : 0) : null;
    const bundle = financialDataAvailable
      ? (overdueCount > 0
        ? roundUp((overdueCount * noteValue + bundleNext) * (1 - rates.bundle))
        : 0)
      : null;
    const annual = financialDataAvailable
      ? (overdueCount > 0
        ? roundUp(noteValue * 12 * (1 - rates.annual))
        : 0)
      : null;
    const cardSettlement = financialDataAvailable && settlement > 0 ? roundUp(settlement / 12) : (financialDataAvailable ? 0 : null);
    const cardAnnual = financialDataAvailable && annual > 0 ? roundUp(annual / 12) : (financialDataAvailable ? 0 : null);
    // Pix Automático em 21 parcelas: parte do Valor Aberto, a mesma base da
    // quitação — não do valor com juros (21/10/2026). Sem desconto, Valor
    // Aberto ÷ 21; com desconto, só o % do Pix Automático, ÷ 21. Arredonda
    // para cima, como o cartão.
    const pixAutoBase = financialDataAvailable ? openValue : 0;
    const pixAuto = financialDataAvailable ? roundUp(pixAutoBase / PIX_AUTO_PARCELAS) : null;
    const pixAutoDiscount = financialDataAvailable
      ? roundUp((pixAutoBase * (1 - rates.pix_automatico)) / PIX_AUTO_PARCELAS)
      : null;
    // UMA parcela em atraso com o desconto da parcela (25/10/2026). O
    // {{parcela_desconto}} é a soma de TODAS as atrasadas; este é o de uma só.
    // Sem parcela em atraso, zero, como a junção e o anual.
    const overdueOneDiscounted = financialDataAvailable
      ? (overdueCount > 0 ? roundUp(noteValue * (1 - rates.overdue)) : 0)
      : null;
    // Pix Automático só na parcela (20/10/2026): UMA parcela (valor em atraso ÷
    // parcelas em atraso) com o desconto do Pix Automático (25/10/2026; antes,
    // o da parcela — quem mudava o % Pix não via efeito nela).
    const pixAutoParcela = financialDataAvailable
      ? (overdueCount > 0 ? roundUp(noteValue * (1 - rates.pix_automatico)) : 0)
      : null;
    // Cartão Recorrente (27/10/2026): o Pix Automático clonado — a mesma base
    // (Valor Aberto), as mesmas parcelas, com o % do Cartão Recorrente.
    const cardRecurring = financialDataAvailable ? roundUp(pixAutoBase / PIX_AUTO_PARCELAS) : null;
    const cardRecurringDiscount = financialDataAvailable
      ? roundUp((pixAutoBase * (1 - rates.cartao_recorrente)) / PIX_AUTO_PARCELAS)
      : null;
    const cardRecurringParcela = financialDataAvailable
      ? (overdueCount > 0 ? roundUp(noteValue * (1 - rates.cartao_recorrente)) : 0)
      : null;
    // As outras quantidades de parcelas (16/10/2026), na mesma conta: o total
    // da modalidade ÷ n, arredondado para cima. Chave = n de parcelas.
    const emParcelas = (total, parcelamentos = PARCELAMENTOS) => Object.fromEntries(parcelamentos.map((n) => [
      n,
      financialDataAvailable ? (total > 0 ? roundUp(total / n) : 0) : null,
    ]));
    const installments = {
      bundle: emParcelas(bundle, PARCELAMENTOS_JUNCAO),
      cardSettlement: emParcelas(settlement),
      cardAnnual: emParcelas(annual),
      pixAuto: emParcelas(pixAutoBase),
      pixAutoDiscount: emParcelas(pixAutoBase * (1 - rates.pix_automatico)),
      cardRecurring: emParcelas(pixAutoBase),
      cardRecurringDiscount: emParcelas(pixAutoBase * (1 - rates.cartao_recorrente)),
    };

    const issues = [];
    const blockingIssues = [];
    const addBlockingIssue = (message) => {
      if (!blockingIssues.includes(message)) blockingIssues.push(message);
      if (!issues.includes(message)) issues.push(message);
    };
    const validateRequiredNumber = (label, parsed) => {
      if (parsed.valid) return;
      if (parsed.empty) addBlockingIssue(`${label} ausente`);
      else if (parsed.reason === "integer") addBlockingIssue(`${label} deve ser um número inteiro`);
      else if (parsed.reason === "range") addBlockingIssue(`${label} deve ser maior que zero`);
      else addBlockingIssue(`${label} inválido`);
    };
    if (financialDataAvailable) {
      validateRequiredNumber("Parcelas em atraso", parsedOverdueCount);
      validateRequiredNumber("Valor", parsedValue);
      validateRequiredNumber("Valor aberto", parsedOpenValue);
      validateRequiredNumber("Valor atualizado", parsedUpdatedValue);
      if (!parsedProtest.valid) addBlockingIssue("Protesto inválido");
    }
    Object.entries(parsedDiscounts).forEach(([key, parsed]) => {
      if (parsed.valid) return;
      const label = discountFields[key].label;
      if (parsed.empty) addBlockingIssue(`${label} ausente`);
      else if (parsed.reason === "range") addBlockingIssue(`${label} deve ficar entre 0% e 100%`);
      else addBlockingIssue(`${label} inválido`);
    });
    if (!name) issues.push("Nome ausente");
    if (!contract) issues.push("Contrato ausente");
    if (!saleType && !financialDataAvailable) issues.push("Empresa ausente");
    if (record.sourceType !== "report-245" && !isValidPhone(contact)) issues.push("WhatsApp ausente");

    return {
      rowNumber: record.rowNumber,
      sourceType: record.sourceType || "mailing",
      financialDataAvailable,
      name,
      firstName: firstName(name),
      cpf,
      contract,
      overdueCount,
      protest,
      value,
      openValue,
      openValueFile,
      // Preenchido por `buildCampaign`: a soma do contrato na campanha inteira.
      openValueTotal: openValueFile,
      updatedValue,
      overdueDiscounted,
      overdueOneDiscounted,
      settlement,
      valueWithInterest,
      bundle,
      bundleNext,
      noteValue,
      reportInstallment,
      // A junção só precisa da parcela de nota quando ainda há uma a vencer.
      bundleNoteFound: nota ? (!nota.aVencer || nota.parcela !== null) : true,
      noteFound: nota ? nota.parcela !== null : true,
      annual,
      cardSettlement,
      cardAnnual,
      pixAuto,
      pixAutoDiscount,
      pixAutoParcela,
      cardRecurring,
      cardRecurringDiscount,
      cardRecurringParcela,
      installments,
      mailing: mailingFieldsFor(record),
      saleType,
      company: mapCompany(saleType),
      phone: contact,
      phoneDigits: phoneDigits(contact),
      whatsAppPhone: phoneForWhatsApp(contact),
      phone2: secondPhone,
      protocol: getField(record, "Código") || contract,
      birthday: getField(record, "Aniversariante"),
      shortLink: getField(record, "Link curto"),
      issues,
      blockingIssues,
      hasBlockingIssues: blockingIssues.length > 0,
      status: issues.length ? "Revisar" : "Pronto",
      source: record.values,
    };
  }

  function variablesFor(item, discounts) {
    return {
      nome: titleCase(item.name),
      primeiro_nome: item.firstName,
      // Só os 5 últimos dígitos (19/10/2026): o CPF inteiro não sai do navegador.
      cpf: maskCpf(item.cpf),
      contrato: item.contract,
      protocolo: item.protocol,
      empresa: item.company,
      atendimento: supportPhoneFor(item.company),
      telefone: item.phone,
      parcela_desconto: formatCurrency(item.overdueDiscounted),
      uma_parcela_desconto: formatCurrency(item.overdueOneDiscounted),
      quitacao: formatCurrency(item.settlement),
      valor_com_juros: formatCurrency(item.valueWithInterest),
      juncao: formatCurrency(item.bundle),
      anual: formatCurrency(item.annual),
      // As parceladas saem com as vezes, «12x de R$ 59,00» (27/10/2026). O
      // 12x do cartão segue em {{cartao_quitacao}} / {{cartao_anual}}.
      juncao_6x: emVezes(6, item.installments?.bundle[6]),
      juncao_12x: emVezes(12, item.installments?.bundle[12]),
      cartao_quitacao: emVezes(12, item.cardSettlement),
      cartao_quitacao_20x: emVezes(20, item.installments?.cardSettlement[20]),
      cartao_quitacao_21x: emVezes(21, item.installments?.cardSettlement[21]),
      cartao_anual: emVezes(12, item.cardAnnual),
      cartao_anual_20x: emVezes(20, item.installments?.cardAnnual[20]),
      cartao_anual_21x: emVezes(21, item.installments?.cardAnnual[21]),
      pix_automatico_12x: emVezes(12, item.installments?.pixAuto[12]),
      pix_automatico_20x: emVezes(20, item.installments?.pixAuto[20]),
      pix_automatico_21x: emVezes(21, item.pixAuto),
      pix_automatico_desconto_12x: emVezes(12, item.installments?.pixAutoDiscount[12]),
      pix_automatico_desconto_20x: emVezes(20, item.installments?.pixAutoDiscount[20]),
      pix_automatico_desconto_21x: emVezes(21, item.pixAutoDiscount),
      // A parcela do próprio contrato não é parcelamento: só o valor.
      pix_automatico_parcela: formatCurrency(item.pixAutoParcela),
      cartao_recorrente_12x: emVezes(12, item.installments?.cardRecurring?.[12]),
      cartao_recorrente_20x: emVezes(20, item.installments?.cardRecurring?.[20]),
      cartao_recorrente_21x: emVezes(21, item.cardRecurring),
      cartao_recorrente_desconto_12x: emVezes(12, item.installments?.cardRecurringDiscount?.[12]),
      cartao_recorrente_desconto_20x: emVezes(20, item.installments?.cardRecurringDiscount?.[20]),
      cartao_recorrente_desconto_21x: emVezes(21, item.cardRecurringDiscount),
      cartao_recorrente_parcela: formatCurrency(item.cardRecurringParcela),
      ...(item.mailing || {}),
      pct_atraso: formatPercent(discounts.overdue),
      pct_quitacao: formatPercent(discounts.settlement),
      pct_juros: formatPercent(discounts.interest),
      pct_juncao: formatPercent(discounts.bundle),
      pct_anual: formatPercent(discounts.annual),
      pct_pix_automatico: formatPercent(discounts.pix_automatico ?? DEFAULT_DISCOUNTS.pix_automatico),
      pct_cartao_recorrente: formatPercent(discounts.cartao_recorrente ?? DEFAULT_DISCOUNTS.cartao_recorrente),
      link: item.shortLink,
      // O parcelamento refeito para não ficar abaixo do mínimo (27/10/2026,
      // `parcela-minima.ts`): «21x de R$ 15,00» vira «10x de R$ 32,00».
      ...(item.variableOverrides || {}),
    };
  }

  /**
   * A variável de parcelamento já com as vezes: «12x de R$ 59,00» (27/10/2026).
   * As vezes saíram do texto da mensagem e moram aqui, e é isso que deixa a
   * campanha refazer o parcelamento quando a parcela fica abaixo do mínimo.
   */
  function emVezes(vezes, valor) {
    const reais = formatCurrency(valor);
    return reais ? `${vezes}x de ${reais}` : "";
  }

  function renderTemplate(template, variables) {
    return String(template ?? "").replace(/{{\s*([a-z0-9_]+)\s*}}/gi, (_, key) => variables[key] ?? "");
  }

  function templateRequiresFinancialData(template) {
    return /{{\s*(?:parcela_desconto|uma_parcela_desconto|quitacao|valor_com_juros|juncao(?:_(?:6|12)x)?|anual|cartao_quitacao(?:_2[01]x)?|cartao_anual(?:_2[01]x)?|(?:pix_automatico|cartao_recorrente)(?:_desconto)?_(?:12|20|21)x|(?:pix_automatico|cartao_recorrente)_parcela)\s*}}/i
      .test(String(template ?? ""));
  }

  /** Os dados do mailing ({{cidade}}, {{endereco}}…) que a mensagem cita. */
  function mailingFieldsInTemplate(template) {
    const text = String(template ?? "");
    return MAILING_FIELDS.filter((field) => new RegExp(`{{\\s*${field.key}\\s*}}`, "i").test(text));
  }

  /** A mensagem cita esta variável? (`{{ x }}` vale, como em `renderTemplate`) */
  function templateUsesVariable(template, key) {
    return new RegExp(`{{\\s*${key}\\s*}}`, "i").test(String(template ?? ""));
  }

  function templateWithoutForwarder(template) {
    return withCompanySupportPhone(template);
  }

  function finishMessage(message) {
    return String(message ?? "");
  }

  function normalizeSenders(senders) {
    const list = Array.isArray(senders)
      ? senders
      : String(senders ?? "").split(/[,;\n]+/);
    return [...new Set(list.map((name) => String(name).trim()).filter(Boolean))];
  }

  function buildCampaign(records, options = {}) {
    const discounts = { ...DEFAULT_DISCOUNTS, ...(options.discounts || {}) };
    const senders = normalizeSenders(options.senders);
    const template = templateWithoutForwarder(options.template || TEMPLATES[0].body);
    const requiresFinancialData = templateRequiresFinancialData(template);
    const mailingFieldsUsed = mailingFieldsInTemplate(template);
    const usesCompany = templateUsesVariable(template, "empresa") || templateUsesVariable(template, "atendimento");
    const usesLink = templateUsesVariable(template, "link");
    const usesCpf = templateUsesVariable(template, "cpf");
    const usesBundle = /{{\s*juncao(?:_(?:6|12)x)?\s*}}/i.test(template);
    const usesNote = /{{\s*(?:uma_parcela_desconto|anual|cartao_anual(?:_2[01]x)?|pix_automatico_parcela|cartao_recorrente_parcela)\s*}}/i
      .test(template);

    const items = records.map((record, index) => {
      const item = deriveRecord(record, discounts);
      if (!item.financialDataAvailable && requiresFinancialData) {
        const issue = "O modelo selecionado exige valores financeiros indisponíveis no relatório 245";
        if (!item.issues.includes(issue)) item.issues.push(issue);
        if (!item.blockingIssues.includes(issue)) item.blockingIssues.push(issue);
        item.hasBlockingIssues = true;
        item.status = "Revisar";
      }
      // A mensagem cita um dado do mailing que este cliente não tem: sairia um
      // buraco no texto. Não trava — só pede revisão.
      mailingFieldsUsed.forEach((field) => {
        if (item.mailing[field.key]) return;
        item.issues.push(`${field.header} ausente no mailing`);
        item.status = "Revisar";
      });
      // O mesmo para o que a mensagem cita e sairia errado ou em branco
      // (25/10/2026). Também não trava.
      const revisar = (issue) => {
        if (!item.issues.includes(issue)) item.issues.push(issue);
        item.status = "Revisar";
      };
      if (usesCompany && item.saleType && !companyRecognized(item.saleType)) {
        revisar(`Tp. Venda «${item.saleType}» não reconhecido: a empresa sai «${item.company}» e o 0800 da Bookplay`);
      }
      if (usesLink && !item.shortLink) revisar("Link curto ausente no mailing");
      if (usesBundle && item.financialDataAvailable && !item.bundleNoteFound) {
        revisar(JUNCAO_SEM_PARCELA_DE_NOTA);
      }
      if (usesNote && item.financialDataAvailable && !item.noteFound) {
        revisar(PARCELA_SEM_VALOR_DE_NOTA);
      }
      if (usesCpf && !item.cpf) {
        revisar(item.sourceType === "report-245" ? "CPF ausente: o relatório 245 não traz CPF" : "CPF ausente no mailing");
      }
      item.sender = senders.length ? senders[index % senders.length] : "";
      if (!item.sender) {
        item.issues.push("Quem encaminhará não informado");
        item.status = "Revisar";
      }
      item.message = finishMessage(renderTemplate(template, variablesFor(item, discounts)));
      return item;
    });

    // VALOR EM ABERTO total (21/10/2026): o mesmo NR em mais de uma linha soma,
    // e cada linha do contrato mostra o total dele. Sem valor no arquivo, vazio.
    const totalPorContrato = new Map();
    items.forEach((item) => {
      const nr = String(item.contract ?? "").trim();
      if (!nr || item.openValueFile == null) return;
      totalPorContrato.set(nr, (totalPorContrato.get(nr) ?? 0) + Math.round(item.openValueFile * 100));
    });
    items.forEach((item) => {
      const nr = String(item.contract ?? "").trim();
      if (nr && totalPorContrato.has(nr)) item.openValueTotal = totalPorContrato.get(nr) / 100;
    });
    return items;
  }

  function csvCell(value) {
    const text = String(value ?? "");
    return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function safeCsvCell(value) {
    const text = String(value ?? "").replace(/\0/g, "");
    const protectedText = /^[\u0009\u000A\u000D\u0020]*[=+\-@]/.test(text) ? `'${text}` : text;
    return csvCell(protectedText);
  }

  function excludedRecordsToCsv(parsedReport) {
    if (!parsedReport || !Array.isArray(parsedReport.originalHeaders) || !Array.isArray(parsedReport.excludedRecords)) {
      throw new TypeError("Relatório de cobranças inválido para exportação.");
    }

    const headers = ["MOTIVO_EXCLUSAO", "CODIGO_MOTIVO", "LINHA_ORIGINAL", ...parsedReport.originalHeaders];
    const rows = parsedReport.excludedRecords.map((excluded) => {
      const originalRow = Array.isArray(excluded.originalRow)
        ? excluded.originalRow
        : parsedReport.originalHeaders.map((header) => excluded.originalValues?.[header] ?? "");
      return [excluded.reason, excluded.reasonCode, excluded.rowNumber, ...originalRow];
    });
    return `\uFEFF${[headers, ...rows].map((row) => row.map(safeCsvCell).join(";")).join("\r\n")}`;
  }

  /**
   * As colunas da campanha exportada (Cleber, 07/10/2026): só o que o operador
   * usa para enviar. CPF, valores, STATUS e PENDÊNCIAS saíram — a mensagem já
   * leva os valores. Mesma lista do Excel (`xlsx-export.js`).
   */
  const CAMPAIGN_COLUMNS = Object.freeze([
    "NOME", "CONTRATO (NR)", "EMPRESA", "VALOR EM ABERTO", "WHATSAPP", "FONE 2", "MENSAGEM", "ENCAMINHADA POR",
  ]);

  function campaignRow(item) {
    const aberto = item.openValueTotal == null ? "" : formatCurrency(item.openValueTotal);
    return [item.name, item.contract, item.company, aberto, item.phone, item.phone2 || "", item.message, item.sender];
  }

  function campaignToCsv(items) {
    const rows = items.map(campaignRow);
    return `﻿${[CAMPAIGN_COLUMNS, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
  }

  function templateById(id) {
    return TEMPLATES.find((template) => template.id === id) || TEMPLATES[0];
  }

  export const CampaignCore = Object.freeze({
    DEFAULT_DISCOUNTS,
    DEFAULT_SENDERS,
    TEMPLATES,
    PARCELAMENTOS,
    MAILING_FIELDS,
    normalizeHeader,
    parseDelimited,
    detectDelimiter,
    decodeBytes,
    parseMailing,
    isReport245Rows,
    parseReport245,
    parseNumber,
    parseNumberStrict,
    percentToRate,
    mapCompany,
    companyRecognized,
    supportPhoneFor,
    withCompanySupportPhone,
    formatOperator,
    formatCurrency,
    formatPercent,
    deriveRecord,
    parcelaDeNota,
    JUNCAO_SEM_PARCELA_DE_NOTA,
    PARCELA_SEM_VALOR_DE_NOTA,
    variablesFor,
    maskCpf,
    renderTemplate,
    templateRequiresFinancialData,
    normalizeSenders,
    buildCampaign,
    campaignToCsv,
    CAMPAIGN_COLUMNS,
    campaignRow,
    excludedRecordsToCsv,
    templateById,
    isValidPhone,
    phoneForWhatsApp,
  });
