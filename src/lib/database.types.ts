export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      _definicoes_antes_20261113230000: {
        Row: {
          definicao: string
          funcao: string
        }
        ComputedFields: never
        Insert: {
          definicao: string
          funcao: string
        }
        Update: {
          definicao?: string
          funcao?: string
        }
        Relationships: []
      }
      abobora_caca: {
        Row: {
          desligada_em: string | null
          desligada_por_nome: string | null
          dia: string | null
          id: number
          ligada_em: string | null
          ligada_por: string | null
          ligada_por_nome: string | null
          proxima_em: string | null
          tema: string
        }
        ComputedFields: never
        Insert: {
          desligada_em?: string | null
          desligada_por_nome?: string | null
          dia?: string | null
          id?: number
          ligada_em?: string | null
          ligada_por?: string | null
          ligada_por_nome?: string | null
          proxima_em?: string | null
          tema?: string
        }
        Update: {
          desligada_em?: string | null
          desligada_por_nome?: string | null
          dia?: string | null
          id?: number
          ligada_em?: string | null
          ligada_por?: string | null
          ligada_por_nome?: string | null
          proxima_em?: string | null
          tema?: string
        }
        Relationships: []
      }
      abobora_rodadas: {
        Row: {
          achada_em: string | null
          achada_por: string | null
          achada_por_foto: string | null
          achada_por_nome: string | null
          achada_por_setor: string | null
          bruxa: number | null
          dia: string
          dobrado: boolean
          expira_em: string
          finalizada_em: string | null
          finalizada_por: string | null
          finalizada_por_nome: string | null
          headshot: boolean
          headshot_mais_rapido_do_dia: boolean
          id: number
          mais_rapida_do_dia: boolean
          ms: number | null
          origem: string
          semente: number
          situacao: string
          solta_em: string
          tema: string
          tiro: string | null
          zumbi: number | null
        }
        ComputedFields: never
        Insert: {
          achada_em?: string | null
          achada_por?: string | null
          achada_por_foto?: string | null
          achada_por_nome?: string | null
          achada_por_setor?: string | null
          bruxa?: number | null
          dia: string
          dobrado?: boolean
          expira_em: string
          finalizada_em?: string | null
          finalizada_por?: string | null
          finalizada_por_nome?: string | null
          headshot?: boolean
          headshot_mais_rapido_do_dia?: boolean
          id?: never
          mais_rapida_do_dia?: boolean
          ms?: number | null
          origem?: string
          semente: number
          situacao?: string
          solta_em?: string
          tema?: string
          tiro?: string | null
          zumbi?: number | null
        }
        Update: {
          achada_em?: string | null
          achada_por?: string | null
          achada_por_foto?: string | null
          achada_por_nome?: string | null
          achada_por_setor?: string | null
          bruxa?: number | null
          dia?: string
          dobrado?: boolean
          expira_em?: string
          finalizada_em?: string | null
          finalizada_por?: string | null
          finalizada_por_nome?: string | null
          headshot?: boolean
          headshot_mais_rapido_do_dia?: boolean
          id?: never
          mais_rapida_do_dia?: boolean
          ms?: number | null
          origem?: string
          semente?: number
          situacao?: string
          solta_em?: string
          tema?: string
          tiro?: string | null
          zumbi?: number | null
        }
        Relationships: []
      }
      aceites_termo: {
        Row: {
          aceito_em: string
          id: string
          ip: string | null
          termo_id: string
          user_agent: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          id?: string
          ip?: string | null
          termo_id: string
          user_agent?: string | null
          usuario_id: string
        }
        Update: {
          aceito_em?: string
          id?: string
          ip?: string | null
          termo_id?: string
          user_agent?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aceites_termo_termo_id_fkey"
            columns: ["termo_id"]
            isOneToOne: false
            referencedRelation: "termos_uso"
            referencedColumns: ["id"]
          },
        ]
      }
      acordos: {
        Row: {
          acordo_grupo_id: string | null
          atualizado_em: string
          criado_em: string
          data_cadastro: string
          data_pagamento: string | null
          empresa_id: string
          estado_uf: string | null
          id: string
          instituicao: string | null
          nome_cliente: string
          nr_cliente: string
          numero_parcela: number | null
          observacoes: string | null
          operador_id: string
          operador_vinculado_id: string | null
          pago_em: string | null
          par_acordo_id: string | null
          parcelas: number | null
          setor_id: string | null
          status: string
          tag_ids: string[] | null
          tipo: string
          tipo_receptivo: string | null
          tipo_vinculo: string
          usou_quarenta_pct: boolean
          valor: number
          valor_entrada: number | null
          valor_total: number | null
          vencimento: string
          vinculo_operador_id: string | null
          vinculo_operador_nome: string | null
          whatsapp: string | null
          extra_absorvido: boolean | null
        }
        ComputedFields: "extra_absorvido"
        Insert: {
          acordo_grupo_id?: string | null
          atualizado_em?: string
          criado_em?: string
          data_cadastro?: string
          data_pagamento?: string | null
          empresa_id: string
          estado_uf?: string | null
          id?: string
          instituicao?: string | null
          nome_cliente: string
          nr_cliente: string
          numero_parcela?: number | null
          observacoes?: string | null
          operador_id: string
          operador_vinculado_id?: string | null
          pago_em?: string | null
          par_acordo_id?: string | null
          parcelas?: number | null
          setor_id?: string | null
          status: string
          tag_ids?: string[] | null
          tipo: string
          tipo_receptivo?: string | null
          tipo_vinculo?: string
          usou_quarenta_pct?: boolean
          valor: number
          valor_entrada?: number | null
          valor_total?: number | null
          vencimento: string
          vinculo_operador_id?: string | null
          vinculo_operador_nome?: string | null
          whatsapp?: string | null
        }
        Update: {
          acordo_grupo_id?: string | null
          atualizado_em?: string
          criado_em?: string
          data_cadastro?: string
          data_pagamento?: string | null
          empresa_id?: string
          estado_uf?: string | null
          id?: string
          instituicao?: string | null
          nome_cliente?: string
          nr_cliente?: string
          numero_parcela?: number | null
          observacoes?: string | null
          operador_id?: string
          operador_vinculado_id?: string | null
          pago_em?: string | null
          par_acordo_id?: string | null
          parcelas?: number | null
          setor_id?: string | null
          status?: string
          tag_ids?: string[] | null
          tipo?: string
          tipo_receptivo?: string | null
          tipo_vinculo?: string
          usou_quarenta_pct?: boolean
          valor?: number
          valor_entrada?: number | null
          valor_total?: number | null
          vencimento?: string
          vinculo_operador_id?: string | null
          vinculo_operador_nome?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acordos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acordos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acordos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      acordos_mensagens_whatsapp: {
        Row: {
          atualizado_em: string
          conteudo: string
          criado_em: string
          id: string
          ordem: number
          status: string
          titulo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          conteudo: string
          criado_em?: string
          id?: string
          ordem?: number
          status: string
          titulo: string
          usuario_id: string
        }
        Update: {
          atualizado_em?: string
          conteudo?: string
          criado_em?: string
          id?: string
          ordem?: number
          status?: string
          titulo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "acordos_mensagens_whatsapp_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_config: {
        Row: {
          empresa_id: string | null
          enabled: boolean
          id: string
          max_cols: number
          max_rows: number
          model: string
          prompt_system: string
          temperature: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          empresa_id?: string | null
          enabled?: boolean
          id?: string
          max_cols?: number
          max_rows?: number
          model?: string
          prompt_system?: string
          temperature?: number
          updated_at?: string
        }
        Update: {
          empresa_id?: string | null
          enabled?: boolean
          id?: string
          max_cols?: number
          max_rows?: number
          model?: string
          prompt_system?: string
          temperature?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      analitico_ajustes_eventos: {
        Row: {
          ajuste_id: string
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          delta: number | null
          empresa_id: string
          id: string
          observacao: string | null
          tipo: string
          valor_anterior: number | null
          valor_novo: number | null
        }
        ComputedFields: never
        Insert: {
          ajuste_id: string
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          delta?: number | null
          empresa_id: string
          id?: string
          observacao?: string | null
          tipo: string
          valor_anterior?: number | null
          valor_novo?: number | null
        }
        Update: {
          ajuste_id?: string
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          delta?: number | null
          empresa_id?: string
          id?: string
          observacao?: string | null
          tipo?: string
          valor_anterior?: number | null
          valor_novo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "analitico_ajustes_eventos_ajuste_id_fkey"
            columns: ["ajuste_id"]
            isOneToOne: false
            referencedRelation: "analitico_ajustes_manuais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ajustes_eventos_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ajustes_eventos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      analitico_ajustes_manuais: {
        Row: {
          alvo: string
          atualizado_em: string
          cancelado: boolean
          cancelado_em: string | null
          cancelado_por: string | null
          cancelado_por_nome: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          editado_por: string | null
          editado_por_nome: string | null
          empresa_id: string
          equipe_id: string | null
          id: string
          mes_referencia: string
          motivo: string
          motivo_cancelamento: string | null
          operador_id: string | null
          setor_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          alvo?: string
          atualizado_em?: string
          cancelado?: boolean
          cancelado_em?: string | null
          cancelado_por?: string | null
          cancelado_por_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          editado_por?: string | null
          editado_por_nome?: string | null
          empresa_id: string
          equipe_id?: string | null
          id?: string
          mes_referencia: string
          motivo: string
          motivo_cancelamento?: string | null
          operador_id?: string | null
          setor_id?: string | null
          valor: number
        }
        Update: {
          alvo?: string
          atualizado_em?: string
          cancelado?: boolean
          cancelado_em?: string | null
          cancelado_por?: string | null
          cancelado_por_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          editado_por?: string | null
          editado_por_nome?: string | null
          empresa_id?: string
          equipe_id?: string | null
          id?: string
          mes_referencia?: string
          motivo?: string
          motivo_cancelamento?: string | null
          operador_id?: string | null
          setor_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "analitico_ajustes_manuais_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ajustes_manuais_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ajustes_manuais_editado_por_fkey"
            columns: ["editado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ajustes_manuais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ajustes_manuais_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ajustes_manuais_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      analitico_colchao_fora_meta: {
        Row: {
          chave_deduplicacao: string
          codigo: string
          data_pagamento: string
          empresa_id: string
          equipe: string
          forma_pagamento: string
          id: number
          importado_em: string
          importado_por_id: string | null
          lote_id: string
          mes_referencia: string
          nome_cliente: string | null
          nr_documento: string
          operador_id: string | null
          operador_usuario: string
          parcela: string
          setor_id: string | null
          tipo_comissao: string | null
          titulo: string
          total_ho: number
          tpdoc_original: string
          valor_recebido: number
        }
        ComputedFields: never
        Insert: {
          chave_deduplicacao: string
          codigo: string
          data_pagamento: string
          empresa_id: string
          equipe?: string
          forma_pagamento: string
          id?: never
          importado_em?: string
          importado_por_id?: string | null
          lote_id: string
          mes_referencia: string
          nome_cliente?: string | null
          nr_documento?: string
          operador_id?: string | null
          operador_usuario: string
          parcela?: string
          setor_id?: string | null
          tipo_comissao?: string | null
          titulo?: string
          total_ho?: number
          tpdoc_original: string
          valor_recebido?: number
        }
        Update: {
          chave_deduplicacao?: string
          codigo?: string
          data_pagamento?: string
          empresa_id?: string
          equipe?: string
          forma_pagamento?: string
          id?: never
          importado_em?: string
          importado_por_id?: string | null
          lote_id?: string
          mes_referencia?: string
          nome_cliente?: string | null
          nr_documento?: string
          operador_id?: string | null
          operador_usuario?: string
          parcela?: string
          setor_id?: string | null
          tipo_comissao?: string | null
          titulo?: string
          total_ho?: number
          tpdoc_original?: string
          valor_recebido?: number
        }
        Relationships: [
          {
            foreignKeyName: "analitico_colchao_fora_meta_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_colchao_fora_meta_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_colchao_fora_meta_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      analitico_exclusoes_setor: {
        Row: {
          criado_em: string
          empresa_id: string
          excluido_por: string | null
          id: string
          mes: string
          setor_id: string
          setor_origem_id: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          empresa_id: string
          excluido_por?: string | null
          id?: string
          mes: string
          setor_id: string
          setor_origem_id?: string | null
        }
        Update: {
          criado_em?: string
          empresa_id?: string
          excluido_por?: string | null
          id?: string
          mes?: string
          setor_id?: string
          setor_origem_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analitico_exclusoes_setor_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_exclusoes_setor_excluido_por_fkey"
            columns: ["excluido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_exclusoes_setor_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_exclusoes_setor_setor_origem_id_fkey"
            columns: ["setor_origem_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      analitico_ranking_config: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          criterio: string
          empresa_id: string
          grupos_incluidos: string[]
          perfis_excluidos: string[]
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          criterio?: string
          empresa_id: string
          grupos_incluidos?: string[]
          perfis_excluidos?: string[]
          setor_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          criterio?: string
          empresa_id?: string
          grupos_incluidos?: string[]
          perfis_excluidos?: string[]
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analitico_ranking_config_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ranking_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_ranking_config_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: true
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      analitico_recebimentos: {
        Row: {
          acordo_id: string | null
          codigo: string
          confirmado_em: string | null
          contribuicao_de_setor_id: string | null
          data_pagamento: string
          empresa_id: string
          espelho_extra: boolean
          forma_detalhe: string | null
          forma_pagamento: string
          id: string
          importado_em: string
          importado_por_id: string | null
          instituicao: string | null
          lote_id: string
          mes_referencia: string
          nome_cliente: string | null
          operador_id: string | null
          operador_usuario: string
          pagamentos_detalhados: Json | null
          procedencia: string
          setor_id: string | null
          status_tabulacao: string
          tipo_comissao: string | null
          total_ho: number
          valor_recebido: number
          visto: boolean
        }
        ComputedFields: never
        Insert: {
          acordo_id?: string | null
          codigo: string
          confirmado_em?: string | null
          contribuicao_de_setor_id?: string | null
          data_pagamento: string
          empresa_id: string
          espelho_extra?: boolean
          forma_detalhe?: string | null
          forma_pagamento: string
          id?: string
          importado_em?: string
          importado_por_id?: string | null
          instituicao?: string | null
          lote_id: string
          mes_referencia: string
          nome_cliente?: string | null
          operador_id?: string | null
          operador_usuario: string
          pagamentos_detalhados?: Json | null
          procedencia?: string
          setor_id?: string | null
          status_tabulacao?: string
          tipo_comissao?: string | null
          total_ho?: number
          valor_recebido?: number
          visto?: boolean
        }
        Update: {
          acordo_id?: string | null
          codigo?: string
          confirmado_em?: string | null
          contribuicao_de_setor_id?: string | null
          data_pagamento?: string
          empresa_id?: string
          espelho_extra?: boolean
          forma_detalhe?: string | null
          forma_pagamento?: string
          id?: string
          importado_em?: string
          importado_por_id?: string | null
          instituicao?: string | null
          lote_id?: string
          mes_referencia?: string
          nome_cliente?: string | null
          operador_id?: string | null
          operador_usuario?: string
          pagamentos_detalhados?: Json | null
          procedencia?: string
          setor_id?: string | null
          status_tabulacao?: string
          tipo_comissao?: string | null
          total_ho?: number
          valor_recebido?: number
          visto?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "analitico_recebimentos_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "acordos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_recebimentos_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "acordos_deduplicados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_recebimentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_recebimentos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analitico_recebimentos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      analitico_removidos: {
        Row: {
          codigo: string | null
          conteudo: NonNullable<Json>
          data_pagamento: string | null
          empresa_id: string
          id: string
          lote_id: string
          mes_referencia: string | null
          operador_usuario: string | null
          removido_em: string
          removido_por_id: string | null
          restaurado_em: string | null
          restaurado_por_id: string | null
          setor_id: string | null
          valor_recebido: number | null
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          conteudo: NonNullable<Json>
          data_pagamento?: string | null
          empresa_id: string
          id?: string
          lote_id: string
          mes_referencia?: string | null
          operador_usuario?: string | null
          removido_em?: string
          removido_por_id?: string | null
          restaurado_em?: string | null
          restaurado_por_id?: string | null
          setor_id?: string | null
          valor_recebido?: number | null
        }
        Update: {
          codigo?: string | null
          conteudo?: NonNullable<Json>
          data_pagamento?: string | null
          empresa_id?: string
          id?: string
          lote_id?: string
          mes_referencia?: string | null
          operador_usuario?: string | null
          removido_em?: string
          removido_por_id?: string | null
          restaurado_em?: string | null
          restaurado_por_id?: string | null
          setor_id?: string | null
          valor_recebido?: number | null
        }
        Relationships: []
      }
      analitico_resumo_mensal: {
        Row: {
          atualizado_em: string | null
          empresa_id: string
          id: string
          mes: string
          periodo_fim: string | null
          periodo_inicio: string | null
          total_ho: number
          total_operadores: number
          total_pagamentos: number
          total_recebido: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          empresa_id: string
          id?: string
          mes: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          total_ho?: number
          total_operadores?: number
          total_pagamentos?: number
          total_recebido?: number
        }
        Update: {
          atualizado_em?: string | null
          empresa_id?: string
          id?: string
          mes?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          total_ho?: number
          total_operadores?: number
          total_pagamentos?: number
          total_recebido?: number
        }
        Relationships: [
          {
            foreignKeyName: "analitico_resumo_mensal_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      api_rate_limits: {
        Row: {
          atualizado_em: string
          janela_inicio: string
          requisicoes: number
          rota: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          janela_inicio?: string
          requisicoes?: number
          rota: string
          usuario_id: string
        }
        Update: {
          atualizado_em?: string
          janela_inicio?: string
          requisicoes?: number
          rota?: string
          usuario_id?: string
        }
        Relationships: []
      }
      app_instalacoes: {
        Row: {
          aparelho: string | null
          empresa_id: string
          instalado_em: string
          perfil_id: string
          ultima_abertura_em: string
        }
        ComputedFields: never
        Insert: {
          aparelho?: string | null
          empresa_id: string
          instalado_em?: string
          perfil_id: string
          ultima_abertura_em?: string
        }
        Update: {
          aparelho?: string | null
          empresa_id?: string
          instalado_em?: string
          perfil_id?: string
          ultima_abertura_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_instalacoes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      artes_lancadas: {
        Row: {
          conteudo: NonNullable<Json>
          criada_em: string
          criada_por: string | null
          encerrada_em: string | null
          encerrada_por: string | null
          fim: string | null
          id: string
          inicio: string
          modelo: string
          setores: string[] | null
          tema: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          conteudo?: NonNullable<Json>
          criada_em?: string
          criada_por?: string | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          fim?: string | null
          id?: string
          inicio?: string
          modelo: string
          setores?: string[] | null
          tema?: string
          titulo: string
        }
        Update: {
          conteudo?: NonNullable<Json>
          criada_em?: string
          criada_por?: string | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          fim?: string | null
          id?: string
          inicio?: string
          modelo?: string
          setores?: string[] | null
          tema?: string
          titulo?: string
        }
        Relationships: []
      }
      artes_vistas: {
        Row: {
          arte_id: string
          perfil_id: string
          vista_em: string
        }
        ComputedFields: never
        Insert: {
          arte_id: string
          perfil_id: string
          vista_em?: string
        }
        Update: {
          arte_id?: string
          perfil_id?: string
          vista_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "artes_vistas_arte_id_fkey"
            columns: ["arte_id"]
            isOneToOne: false
            referencedRelation: "artes_lancadas"
            referencedColumns: ["id"]
          },
        ]
      }
      atendimento_responsaveis: {
        Row: {
          criado_em: string
          definido_por: string | null
          empresa_id: string
          id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          definido_por?: string | null
          empresa_id: string
          id?: string
          usuario_id: string
        }
        Update: {
          criado_em?: string
          definido_por?: string | null
          empresa_id?: string
          id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "atendimento_responsaveis_definido_por_fkey"
            columns: ["definido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimento_responsaveis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimento_responsaveis_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      ausencias: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          criado_por: string | null
          empresa_id: string
          fim: string
          fora_das_contas: boolean
          id: string
          inicio: string
          meio_periodo: boolean
          observacao: string | null
          operador_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          fim: string
          fora_das_contas?: boolean
          id?: string
          inicio: string
          meio_periodo?: boolean
          observacao?: string | null
          operador_id: string
          tipo: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          fim?: string
          fora_das_contas?: boolean
          id?: string
          inicio?: string
          meio_periodo?: boolean
          observacao?: string | null
          operador_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "ausencias_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "ausencias_tipos"
            referencedColumns: ["tipo"]
          },
        ]
      }
      ausencias_tipos: {
        Row: {
          abate_meta: boolean
          ordem: number
          rotulo: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          abate_meta: boolean
          ordem: number
          rotulo: string
          tipo: string
        }
        Update: {
          abate_meta?: boolean
          ordem?: number
          rotulo?: string
          tipo?: string
        }
        Relationships: []
      }
      autorizacoes_pedidos: {
        Row: {
          acordo_alvo_id: string | null
          acordo_criado_id: string | null
          acordo_editado_id: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por_id: string | null
          decidido_por_nome: string | null
          dono_id: string | null
          dono_nome: string | null
          empresa_id: string
          erro: string | null
          expira_em: string
          extra_atual_id: string | null
          extra_atual_op_id: string | null
          extra_atual_op_nome: string | null
          id: string
          modo: string
          motivo_recusa: string | null
          nr_label: string
          nr_valor: string
          payload: NonNullable<Json>
          resumo: NonNullable<Json>
          setor_id: string | null
          setores_escopo: string[]
          solicitante_id: string
          solicitante_nome: string
          status: string
        }
        ComputedFields: never
        Insert: {
          acordo_alvo_id?: string | null
          acordo_criado_id?: string | null
          acordo_editado_id?: string | null
          criado_em?: string
          decidido_em?: string | null
          decidido_por_id?: string | null
          decidido_por_nome?: string | null
          dono_id?: string | null
          dono_nome?: string | null
          empresa_id: string
          erro?: string | null
          expira_em?: string
          extra_atual_id?: string | null
          extra_atual_op_id?: string | null
          extra_atual_op_nome?: string | null
          id?: string
          modo: string
          motivo_recusa?: string | null
          nr_label: string
          nr_valor: string
          payload: NonNullable<Json>
          resumo?: NonNullable<Json>
          setor_id?: string | null
          setores_escopo?: string[]
          solicitante_id: string
          solicitante_nome: string
          status?: string
        }
        Update: {
          acordo_alvo_id?: string | null
          acordo_criado_id?: string | null
          acordo_editado_id?: string | null
          criado_em?: string
          decidido_em?: string | null
          decidido_por_id?: string | null
          decidido_por_nome?: string | null
          dono_id?: string | null
          dono_nome?: string | null
          empresa_id?: string
          erro?: string | null
          expira_em?: string
          extra_atual_id?: string | null
          extra_atual_op_id?: string | null
          extra_atual_op_nome?: string | null
          id?: string
          modo?: string
          motivo_recusa?: string | null
          nr_label?: string
          nr_valor?: string
          payload?: NonNullable<Json>
          resumo?: NonNullable<Json>
          setor_id?: string | null
          setores_escopo?: string[]
          solicitante_id?: string
          solicitante_nome?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "autorizacoes_pedidos_decidido_por_id_fkey"
            columns: ["decidido_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autorizacoes_pedidos_dono_id_fkey"
            columns: ["dono_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autorizacoes_pedidos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autorizacoes_pedidos_extra_atual_op_id_fkey"
            columns: ["extra_atual_op_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autorizacoes_pedidos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autorizacoes_pedidos_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_nascimento: {
        Row: {
          conteudo: NonNullable<Json>
          criado_em: string
          encerrado_em: string | null
          encerrado_por: string | null
          foto_caminho: string | null
          homenageada_id: string | null
          id: string
          liberado_em: string | null
          liberado_por: string | null
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          conteudo?: NonNullable<Json>
          criado_em?: string
          encerrado_em?: string | null
          encerrado_por?: string | null
          foto_caminho?: string | null
          homenageada_id?: string | null
          id?: string
          liberado_em?: string | null
          liberado_por?: string | null
          setor_id: string
        }
        Update: {
          conteudo?: NonNullable<Json>
          criado_em?: string
          encerrado_em?: string | null
          encerrado_por?: string | null
          foto_caminho?: string | null
          homenageada_id?: string | null
          id?: string
          liberado_em?: string | null
          liberado_por?: string | null
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_nascimento_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_nascimento_recados: {
        Row: {
          aviso_id: string
          criado_em: string
          editado_em: string | null
          perfil_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          aviso_id: string
          criado_em?: string
          editado_em?: string | null
          perfil_id: string
          texto: string
        }
        Update: {
          aviso_id?: string
          criado_em?: string
          editado_em?: string | null
          perfil_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_nascimento_recados_aviso_id_fkey"
            columns: ["aviso_id"]
            isOneToOne: false
            referencedRelation: "avisos_nascimento"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_nascimento_vistas: {
        Row: {
          aviso_id: string
          perfil_id: string
          vista_em: string
        }
        ComputedFields: never
        Insert: {
          aviso_id: string
          perfil_id: string
          vista_em?: string
        }
        Update: {
          aviso_id?: string
          perfil_id?: string
          vista_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_nascimento_vistas_aviso_id_fkey"
            columns: ["aviso_id"]
            isOneToOne: false
            referencedRelation: "avisos_nascimento"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_horas_mapa: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          empresa_codigo: string
          empresa_id: string
          setor_dp: string
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_codigo: string
          empresa_id: string
          setor_dp: string
          setor_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_codigo?: string
          empresa_id?: string
          setor_dp?: string
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "banco_horas_mapa_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_horas_mapa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_horas_mapa_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_horas_setores: {
        Row: {
          arquivo: string | null
          assinatura: string
          depto: string | null
          empresa_codigo: string
          empresa_id: string
          empresa_nome: string | null
          gerado_em: string | null
          hierarquia: string | null
          id: string
          importado_em: string
          importado_por: string | null
          pessoas: NonNullable<Json>
          saldo_em: string
          setor_dp: string
          usuario_dp: string | null
        }
        ComputedFields: never
        Insert: {
          arquivo?: string | null
          assinatura: string
          depto?: string | null
          empresa_codigo: string
          empresa_id: string
          empresa_nome?: string | null
          gerado_em?: string | null
          hierarquia?: string | null
          id?: string
          importado_em?: string
          importado_por?: string | null
          pessoas: NonNullable<Json>
          saldo_em: string
          setor_dp: string
          usuario_dp?: string | null
        }
        Update: {
          arquivo?: string | null
          assinatura?: string
          depto?: string | null
          empresa_codigo?: string
          empresa_id?: string
          empresa_nome?: string | null
          gerado_em?: string | null
          hierarquia?: string | null
          id?: string
          importado_em?: string
          importado_por?: string | null
          pessoas?: NonNullable<Json>
          saldo_em?: string
          setor_dp?: string
          usuario_dp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "banco_horas_setores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "banco_horas_setores_importado_por_fkey"
            columns: ["importado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      bingo_cartelas: {
        Row: {
          criada_em: string
          gritou_em: string | null
          gritou_tipo: string | null
          numeros: number[]
          partida_id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          gritou_em?: string | null
          gritou_tipo?: string | null
          numeros: number[]
          partida_id: string
          perfil_id: string
        }
        Update: {
          criada_em?: string
          gritou_em?: string | null
          gritou_tipo?: string | null
          numeros?: number[]
          partida_id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bingo_cartelas_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "bingo_partidas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bingo_cartelas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      bingo_partidas: {
        Row: {
          auto_intervalo_s: number | null
          auto_marcar_s: number
          auto_pausado: boolean
          criada_em: string
          criada_por: string
          empresa_id: string
          encerrada_em: string | null
          estado: string
          id: string
          painel_id: string
          premio_bingo: string | null
          premio_quina: string | null
          proxima_pedra_em: string | null
          som_na_tv: boolean
          tema: string
        }
        ComputedFields: never
        Insert: {
          auto_intervalo_s?: number | null
          auto_marcar_s?: number
          auto_pausado?: boolean
          criada_em?: string
          criada_por: string
          empresa_id: string
          encerrada_em?: string | null
          estado?: string
          id?: string
          painel_id: string
          premio_bingo?: string | null
          premio_quina?: string | null
          proxima_pedra_em?: string | null
          som_na_tv?: boolean
          tema?: string
        }
        Update: {
          auto_intervalo_s?: number | null
          auto_marcar_s?: number
          auto_pausado?: boolean
          criada_em?: string
          criada_por?: string
          empresa_id?: string
          encerrada_em?: string | null
          estado?: string
          id?: string
          painel_id?: string
          premio_bingo?: string | null
          premio_quina?: string | null
          proxima_pedra_em?: string | null
          som_na_tv?: boolean
          tema?: string
        }
        Relationships: [
          {
            foreignKeyName: "bingo_partidas_criada_por_fkey"
            columns: ["criada_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bingo_partidas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bingo_partidas_painel_id_fkey"
            columns: ["painel_id"]
            isOneToOne: false
            referencedRelation: "tv_paineis"
            referencedColumns: ["id"]
          },
        ]
      }
      bingo_pedras: {
        Row: {
          numero: number
          ordem: number
          partida_id: string
          sorteada_em: string
        }
        ComputedFields: never
        Insert: {
          numero: number
          ordem: number
          partida_id: string
          sorteada_em?: string
        }
        Update: {
          numero?: number
          ordem?: number
          partida_id?: string
          sorteada_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "bingo_pedras_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "bingo_partidas"
            referencedColumns: ["id"]
          },
        ]
      }
      bingo_vitoria_ganhadores: {
        Row: {
          padrao: number[]
          perfil_id: string
          vitoria_id: string
        }
        ComputedFields: never
        Insert: {
          padrao: number[]
          perfil_id: string
          vitoria_id: string
        }
        Update: {
          padrao?: number[]
          perfil_id?: string
          vitoria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bingo_vitoria_ganhadores_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bingo_vitoria_ganhadores_vitoria_id_fkey"
            columns: ["vitoria_id"]
            isOneToOne: false
            referencedRelation: "bingo_vitorias"
            referencedColumns: ["id"]
          },
        ]
      }
      bingo_vitorias: {
        Row: {
          comemorada_em: string
          id: string
          partida_id: string
          por: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          comemorada_em?: string
          id?: string
          partida_id: string
          por?: string | null
          tipo: string
        }
        Update: {
          comemorada_em?: string
          id?: string
          partida_id?: string
          por?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "bingo_vitorias_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "bingo_partidas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bingo_vitorias_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      calendario_eventos: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          criado_por: string | null
          destaque: boolean
          detalhe: string | null
          dia: string
          empresa_id: string
          id: string
          pessoa_id: string | null
          setor_id: string
          tipo: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          destaque?: boolean
          detalhe?: string | null
          dia: string
          empresa_id: string
          id?: string
          pessoa_id?: string | null
          setor_id: string
          tipo: string
          titulo: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          destaque?: boolean
          detalhe?: string | null
          dia?: string
          empresa_id?: string
          id?: string
          pessoa_id?: string | null
          setor_id?: string
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendario_eventos_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendario_eventos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendario_eventos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendario_eventos_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendario_eventos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      calendario_meses: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          expediente_sabado: string | null
          expediente_semana: string | null
          frase: string | null
          mes: string
          publicado_em: string | null
          publicado_por: string | null
          setor_id: string
          tema: string
          titulo: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          expediente_sabado?: string | null
          expediente_semana?: string | null
          frase?: string | null
          mes: string
          publicado_em?: string | null
          publicado_por?: string | null
          setor_id: string
          tema?: string
          titulo?: string | null
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          expediente_sabado?: string | null
          expediente_semana?: string | null
          frase?: string | null
          mes?: string
          publicado_em?: string | null
          publicado_por?: string | null
          setor_id?: string
          tema?: string
          titulo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calendario_meses_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendario_meses_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendario_meses_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendario_meses_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_avaliacoes: {
        Row: {
          alterado_em: string
          bom: boolean | null
          criado_em: string
          empresa_id: string
          lote_id: string
          observacao: string | null
          observado_em: string | null
          operador_id: string
        }
        ComputedFields: never
        Insert: {
          alterado_em?: string
          bom?: boolean | null
          criado_em?: string
          empresa_id: string
          lote_id: string
          observacao?: string | null
          observado_em?: string | null
          operador_id: string
        }
        Update: {
          alterado_em?: string
          bom?: boolean | null
          criado_em?: string
          empresa_id?: string
          lote_id?: string
          observacao?: string | null
          observado_em?: string | null
          operador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_avaliacoes_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "campanha_facil_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_contatos: {
        Row: {
          ativa: boolean
          atualizado_em: string
          base: Json | null
          contrato: string | null
          criado_por: string
          empresa_cliente: string | null
          empresa_id: string
          enviado_em: string | null
          envio_id: string
          expira_em: string
          id: string
          mensagem: string
          mensagem_editada: string | null
          nome: string
          operador_id: string
          ordem: number
          pendencias: string[]
          status: string
          telefone: string | null
          telefone2: string | null
          variaveis: Json | null
          whatsapp: string | null
          whatsapp2: string | null
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          atualizado_em?: string
          base?: Json | null
          contrato?: string | null
          criado_por: string
          empresa_cliente?: string | null
          empresa_id: string
          enviado_em?: string | null
          envio_id: string
          expira_em: string
          id?: string
          mensagem?: string
          mensagem_editada?: string | null
          nome?: string
          operador_id: string
          ordem: number
          pendencias?: string[]
          status?: string
          telefone?: string | null
          telefone2?: string | null
          variaveis?: Json | null
          whatsapp?: string | null
          whatsapp2?: string | null
        }
        Update: {
          ativa?: boolean
          atualizado_em?: string
          base?: Json | null
          contrato?: string | null
          criado_por?: string
          empresa_cliente?: string | null
          empresa_id?: string
          enviado_em?: string | null
          envio_id?: string
          expira_em?: string
          id?: string
          mensagem?: string
          mensagem_editada?: string | null
          nome?: string
          operador_id?: string
          ordem?: number
          pendencias?: string[]
          status?: string
          telefone?: string | null
          telefone2?: string | null
          variaveis?: Json | null
          whatsapp?: string | null
          whatsapp2?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_contatos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_contatos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_contatos_envio_id_fkey"
            columns: ["envio_id"]
            isOneToOne: false
            referencedRelation: "campanha_facil_envios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_contatos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_descontos: {
        Row: {
          annual: number
          atualizado_em: string
          bundle: number
          cartao_recorrente: number
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          interest: number
          nome: string
          overdue: number
          pix_automatico: number
          setor_id: string | null
          settlement: number
        }
        ComputedFields: never
        Insert: {
          annual?: number
          atualizado_em?: string
          bundle?: number
          cartao_recorrente?: number
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          id?: string
          interest?: number
          nome: string
          overdue?: number
          pix_automatico?: number
          setor_id?: string | null
          settlement?: number
        }
        Update: {
          annual?: number
          atualizado_em?: string
          bundle?: number
          cartao_recorrente?: number
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          id?: string
          interest?: number
          nome?: string
          overdue?: number
          pix_automatico?: number
          setor_id?: string | null
          settlement?: number
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_descontos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_descontos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_disparos: {
        Row: {
          contato_id: string | null
          contrato: string | null
          empresa_id: string
          enviado_em: string
          id: number
          numero: string | null
        }
        ComputedFields: never
        Insert: {
          contato_id?: string | null
          contrato?: string | null
          empresa_id: string
          enviado_em?: string
          id?: never
          numero?: string | null
        }
        Update: {
          contato_id?: string | null
          contrato?: string | null
          empresa_id?: string
          enviado_em?: string
          id?: never
          numero?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_disparos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_envios: {
        Row: {
          arquivo_nome: string
          ativa: boolean
          criado_em: string
          criado_por: string
          criado_por_nome: string | null
          empresa_id: string
          expira_em: string
          id: string
          linhas: Json | null
          lote_id: string
          modelo_operador: string | null
          modelo_operador_base: string | null
          operador_id: string
          operador_nome: string
          qtd: number
          repasse: boolean
          setor_id: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          arquivo_nome: string
          ativa?: boolean
          criado_em?: string
          criado_por?: string
          criado_por_nome?: string | null
          empresa_id: string
          expira_em?: string
          id?: string
          linhas?: Json | null
          lote_id: string
          modelo_operador?: string | null
          modelo_operador_base?: string | null
          operador_id: string
          operador_nome: string
          qtd: number
          repasse?: boolean
          setor_id?: string | null
          titulo: string
        }
        Update: {
          arquivo_nome?: string
          ativa?: boolean
          criado_em?: string
          criado_por?: string
          criado_por_nome?: string | null
          empresa_id?: string
          expira_em?: string
          id?: string
          linhas?: Json | null
          lote_id?: string
          modelo_operador?: string | null
          modelo_operador_base?: string | null
          operador_id?: string
          operador_nome?: string
          qtd?: number
          repasse?: boolean
          setor_id?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_envios_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_envios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_envios_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_envios_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cf_envios_lote_fk"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "campanha_facil_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_lotes: {
        Row: {
          arquivo_nome: string
          ativa: boolean
          criado_em: string
          criado_por: string
          criado_por_nome: string | null
          desativada_em: string | null
          editada_em: string | null
          empresa_id: string
          encerrada_em: string | null
          expira_em: string
          id: string
          lancada_em: string | null
          modelo: string | null
          observacoes: number
          placar: Json | null
          relancada_em: string | null
          sem_valores: boolean
          setor_id: string | null
          setor_nome: string | null
          titulo: string
          total: number
          votos_bom: number
          votos_ruim: number
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string
          ativa?: boolean
          criado_em?: string
          criado_por?: string
          criado_por_nome?: string | null
          desativada_em?: string | null
          editada_em?: string | null
          empresa_id: string
          encerrada_em?: string | null
          expira_em?: string
          id?: string
          lancada_em?: string | null
          modelo?: string | null
          observacoes?: number
          placar?: Json | null
          relancada_em?: string | null
          sem_valores?: boolean
          setor_id?: string | null
          setor_nome?: string | null
          titulo: string
          total?: number
          votos_bom?: number
          votos_ruim?: number
        }
        Update: {
          arquivo_nome?: string
          ativa?: boolean
          criado_em?: string
          criado_por?: string
          criado_por_nome?: string | null
          desativada_em?: string | null
          editada_em?: string | null
          empresa_id?: string
          encerrada_em?: string | null
          expira_em?: string
          id?: string
          lancada_em?: string | null
          modelo?: string | null
          observacoes?: number
          placar?: Json | null
          relancada_em?: string | null
          sem_valores?: boolean
          setor_id?: string | null
          setor_nome?: string | null
          titulo?: string
          total?: number
          votos_bom?: number
          votos_ruim?: number
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_lotes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_lotes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_lotes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_mensagens: {
        Row: {
          atualizado_em: string
          categoria: string
          corpo: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          id: string
          setor_id: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          categoria?: string
          corpo: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id: string
          id?: string
          setor_id?: string | null
          titulo: string
        }
        Update: {
          atualizado_em?: string
          categoria?: string
          corpo?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id?: string
          id?: string
          setor_id?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_mensagens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_mensagens_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      campanha_facil_mensagens_favoritas: {
        Row: {
          criado_em: string
          empresa_id: string
          perfil_id: string
          template_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          empresa_id: string
          perfil_id?: string
          template_id: string
        }
        Update: {
          criado_em?: string
          empresa_id?: string
          perfil_id?: string
          template_id?: string
        }
        Relationships: []
      }
      campanha_facil_mensagens_ocultas: {
        Row: {
          criado_em: string
          empresa_id: string
          ocultado_por: string | null
          setor_id: string | null
          template_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          empresa_id: string
          ocultado_por?: string | null
          setor_id?: string | null
          template_id: string
        }
        Update: {
          criado_em?: string
          empresa_id?: string
          ocultado_por?: string | null
          setor_id?: string | null
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campanha_facil_mensagens_ocultas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campanha_facil_mensagens_ocultas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      cantina_config: {
        Row: {
          aberta: boolean
          abre_as: string
          atualizado_em: string
          aviso_texto: string | null
          aviso_titulo: string | null
          cancelamento_min: number
          faixa_min: number
          fecha_as: string
          id: boolean
          preparo_min: number
        }
        ComputedFields: never
        Insert: {
          aberta?: boolean
          abre_as?: string
          atualizado_em?: string
          aviso_texto?: string | null
          aviso_titulo?: string | null
          cancelamento_min?: number
          faixa_min?: number
          fecha_as?: string
          id?: boolean
          preparo_min?: number
        }
        Update: {
          aberta?: boolean
          abre_as?: string
          atualizado_em?: string
          aviso_texto?: string | null
          aviso_titulo?: string | null
          cancelamento_min?: number
          faixa_min?: number
          fecha_as?: string
          id?: boolean
          preparo_min?: number
        }
        Relationships: []
      }
      cantina_itens: {
        Row: {
          ativo: boolean
          atualizado_em: string
          categoria: string
          codigo: number
          criado_em: string
          descricao: string | null
          foto_url: string | null
          id: string
          ingredientes: string[]
          nome: string
          opcoes: string[]
          ordem: number
          pedido_ate: string | null
          pedido_de: string | null
          preco: number
          fn_cantina_item_json: Json | null
        }
        ComputedFields: "fn_cantina_item_json"
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          categoria?: string
          codigo: number
          criado_em?: string
          descricao?: string | null
          foto_url?: string | null
          id?: string
          ingredientes?: string[]
          nome: string
          opcoes?: string[]
          ordem?: number
          pedido_ate?: string | null
          pedido_de?: string | null
          preco: number
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          categoria?: string
          codigo?: number
          criado_em?: string
          descricao?: string | null
          foto_url?: string | null
          id?: string
          ingredientes?: string[]
          nome?: string
          opcoes?: string[]
          ordem?: number
          pedido_ate?: string | null
          pedido_de?: string | null
          preco?: number
        }
        Relationships: []
      }
      cantina_mensagens: {
        Row: {
          autor_id: string | null
          criado_em: string
          id: number
          lado: string
          pedido_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          criado_em?: string
          id?: never
          lado: string
          pedido_id: string
          texto: string
        }
        Update: {
          autor_id?: string | null
          criado_em?: string
          id?: never
          lado?: string
          pedido_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "cantina_mensagens_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cantina_mensagens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "cantina_pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      cantina_pedido_itens: {
        Row: {
          codigo: number | null
          id: number
          item_id: string | null
          nome: string
          observacao: string | null
          opcao: string | null
          pedido_id: string
          preco: number
          quantidade: number
        }
        ComputedFields: never
        Insert: {
          codigo?: number | null
          id?: never
          item_id?: string | null
          nome: string
          observacao?: string | null
          opcao?: string | null
          pedido_id: string
          preco: number
          quantidade: number
        }
        Update: {
          codigo?: number | null
          id?: never
          item_id?: string | null
          nome?: string
          observacao?: string | null
          opcao?: string | null
          pedido_id?: string
          preco?: number
          quantidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "cantina_pedido_itens_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "cantina_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cantina_pedido_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "cantina_pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      cantina_pedidos: {
        Row: {
          atualizado_em: string
          cancelado_pela_cantina: boolean
          criado_em: string
          dia: string
          empresa_id: string | null
          empresa_nome: string | null
          encerrado_em: string | null
          encerrado_por: string | null
          id: string
          lido_cantina_em: string | null
          lido_cliente_em: string | null
          motivo_cancelamento: string | null
          nome: string
          numero: number
          observacao: string | null
          perfil_id: string | null
          preparando_em: string | null
          pronto_em: string | null
          retirada_em: string
          setor_nome: string | null
          status: string
          total: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cancelado_pela_cantina?: boolean
          criado_em?: string
          dia: string
          empresa_id?: string | null
          empresa_nome?: string | null
          encerrado_em?: string | null
          encerrado_por?: string | null
          id?: string
          lido_cantina_em?: string | null
          lido_cliente_em?: string | null
          motivo_cancelamento?: string | null
          nome: string
          numero: number
          observacao?: string | null
          perfil_id?: string | null
          preparando_em?: string | null
          pronto_em?: string | null
          retirada_em: string
          setor_nome?: string | null
          status?: string
          total: number
        }
        Update: {
          atualizado_em?: string
          cancelado_pela_cantina?: boolean
          criado_em?: string
          dia?: string
          empresa_id?: string | null
          empresa_nome?: string | null
          encerrado_em?: string | null
          encerrado_por?: string | null
          id?: string
          lido_cantina_em?: string | null
          lido_cliente_em?: string | null
          motivo_cancelamento?: string | null
          nome?: string
          numero?: number
          observacao?: string | null
          perfil_id?: string | null
          preparando_em?: string | null
          pronto_em?: string | null
          retirada_em?: string
          setor_nome?: string | null
          status?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "cantina_pedidos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cantina_pedidos_encerrado_por_fkey"
            columns: ["encerrado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cantina_pedidos_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      cargos: {
        Row: {
          acesso_total: boolean
          ativo: boolean
          atualizado_em: string
          conta_no_recebimento: boolean
          criado_em: string
          exige_tipo_setor: string | null
          lidera_equipe: boolean
          nivel: number | null
          nome: string
          ordem: number
          pertence_a_setor: boolean
          slug: string
        }
        ComputedFields: never
        Insert: {
          acesso_total?: boolean
          ativo?: boolean
          atualizado_em?: string
          conta_no_recebimento?: boolean
          criado_em?: string
          exige_tipo_setor?: string | null
          lidera_equipe?: boolean
          nivel?: number | null
          nome: string
          ordem: number
          pertence_a_setor: boolean
          slug: string
        }
        Update: {
          acesso_total?: boolean
          ativo?: boolean
          atualizado_em?: string
          conta_no_recebimento?: boolean
          criado_em?: string
          exige_tipo_setor?: string | null
          lidera_equipe?: boolean
          nivel?: number | null
          nome?: string
          ordem?: number
          pertence_a_setor?: boolean
          slug?: string
        }
        Relationships: []
      }
      cargos_permissoes: {
        Row: {
          atualizado_em: string
          cargo: string
          criado_em: string
          descricao: string | null
          empresa_id: string
          id: string
          permissoes: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cargo: string
          criado_em?: string
          descricao?: string | null
          empresa_id: string
          id?: string
          permissoes?: NonNullable<Json>
        }
        Update: {
          atualizado_em?: string
          cargo?: string
          criado_em?: string
          descricao?: string | null
          empresa_id?: string
          id?: string
          permissoes?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "cargos_permissoes_2026_04_16_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cargos_permissoes_cargo_fkey"
            columns: ["cargo"]
            isOneToOne: false
            referencedRelation: "cargos"
            referencedColumns: ["slug"]
          },
        ]
      }
      cargos_permissoes_setor: {
        Row: {
          atualizado_em: string
          cargo: string
          criado_em: string
          empresa_id: string
          id: string
          permissoes: NonNullable<Json>
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cargo: string
          criado_em?: string
          empresa_id: string
          id?: string
          permissoes?: NonNullable<Json>
          setor_id: string
        }
        Update: {
          atualizado_em?: string
          cargo?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          permissoes?: NonNullable<Json>
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cargos_permissoes_setor_cargo_fkey"
            columns: ["cargo"]
            isOneToOne: false
            referencedRelation: "cargos"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "cargos_permissoes_setor_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cargos_permissoes_setor_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_config: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          liberado: boolean
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          liberado?: boolean
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          liberado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "chat_config_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: true
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_conversas: {
        Row: {
          criado_em: string
          criado_por: string | null
          empresa_id: string
          foto_url: string | null
          id: string
          nome: string | null
          par_maior: string | null
          par_menor: string | null
          somente_lideranca: boolean
          tipo: string
          ultima_mensagem_em: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          foto_url?: string | null
          id?: string
          nome?: string | null
          par_maior?: string | null
          par_menor?: string | null
          somente_lideranca?: boolean
          tipo?: string
          ultima_mensagem_em?: string | null
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          foto_url?: string | null
          id?: string
          nome?: string | null
          par_maior?: string | null
          par_menor?: string | null
          somente_lideranca?: boolean
          tipo?: string
          ultima_mensagem_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_conversas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversas_par_maior_fkey"
            columns: ["par_maior"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversas_par_menor_fkey"
            columns: ["par_menor"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_curtidas: {
        Row: {
          criado_em: string
          mensagem_id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          mensagem_id: string
          perfil_id: string
        }
        Update: {
          criado_em?: string
          mensagem_id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_curtidas_mensagem_id_fkey"
            columns: ["mensagem_id"]
            isOneToOne: false
            referencedRelation: "chat_mensagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_curtidas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_disparo_destinos: {
        Row: {
          conversa_id: string
          disparo_id: string
          mensagem_id: string | null
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          conversa_id: string
          disparo_id: string
          mensagem_id?: string | null
          perfil_id: string
        }
        Update: {
          conversa_id?: string
          disparo_id?: string
          mensagem_id?: string | null
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_disparo_destinos_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "chat_conversas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_disparo_destinos_disparo_id_fkey"
            columns: ["disparo_id"]
            isOneToOne: false
            referencedRelation: "chat_disparos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_disparo_destinos_mensagem_id_fkey"
            columns: ["mensagem_id"]
            isOneToOne: false
            referencedRelation: "chat_mensagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_disparo_destinos_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_disparos: {
        Row: {
          anexos: NonNullable<Json>
          autor_id: string
          criado_em: string
          empresa_id: string
          id: string
          texto: string | null
          total_destinos: number
        }
        ComputedFields: never
        Insert: {
          anexos?: NonNullable<Json>
          autor_id: string
          criado_em?: string
          empresa_id: string
          id?: string
          texto?: string | null
          total_destinos?: number
        }
        Update: {
          anexos?: NonNullable<Json>
          autor_id?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          texto?: string | null
          total_destinos?: number
        }
        Relationships: [
          {
            foreignKeyName: "chat_disparos_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_disparos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_mensagens: {
        Row: {
          anexos: NonNullable<Json>
          autor_id: string | null
          conversa_id: string
          criado_em: string
          curtida_em: string | null
          curtida_por: string | null
          disparo_id: string | null
          empresa_id: string
          expurgado_em: string | null
          expurgar_em: string | null
          id: string
          respondendo_id: string | null
          sistema: string | null
          sistema_dados: Json | null
          tem_cpf: boolean
          texto: string | null
        }
        ComputedFields: never
        Insert: {
          anexos?: NonNullable<Json>
          autor_id?: string | null
          conversa_id: string
          criado_em?: string
          curtida_em?: string | null
          curtida_por?: string | null
          disparo_id?: string | null
          empresa_id: string
          expurgado_em?: string | null
          expurgar_em?: string | null
          id?: string
          respondendo_id?: string | null
          sistema?: string | null
          sistema_dados?: Json | null
          tem_cpf?: boolean
          texto?: string | null
        }
        Update: {
          anexos?: NonNullable<Json>
          autor_id?: string | null
          conversa_id?: string
          criado_em?: string
          curtida_em?: string | null
          curtida_por?: string | null
          disparo_id?: string | null
          empresa_id?: string
          expurgado_em?: string | null
          expurgar_em?: string | null
          id?: string
          respondendo_id?: string | null
          sistema?: string | null
          sistema_dados?: Json | null
          tem_cpf?: boolean
          texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_mensagens_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_mensagens_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "chat_conversas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_mensagens_curtida_por_fkey"
            columns: ["curtida_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_mensagens_disparo_id_fkey"
            columns: ["disparo_id"]
            isOneToOne: false
            referencedRelation: "chat_disparos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_mensagens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_mensagens_respondendo_id_fkey"
            columns: ["respondendo_id"]
            isOneToOne: false
            referencedRelation: "chat_mensagens"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_participantes: {
        Row: {
          adicionado_por: string | null
          admin: boolean
          apagada_em: string | null
          conversa_id: string
          entrou_em: string
          fixada_em: string | null
          oculta_em: string | null
          perfil_id: string
          saiu_em: string | null
          ultima_atividade_em: string | null
          ultima_entrega_em: string | null
          ultima_leitura_em: string | null
        }
        ComputedFields: never
        Insert: {
          adicionado_por?: string | null
          admin?: boolean
          apagada_em?: string | null
          conversa_id: string
          entrou_em?: string
          fixada_em?: string | null
          oculta_em?: string | null
          perfil_id: string
          saiu_em?: string | null
          ultima_atividade_em?: string | null
          ultima_entrega_em?: string | null
          ultima_leitura_em?: string | null
        }
        Update: {
          adicionado_por?: string | null
          admin?: boolean
          apagada_em?: string | null
          conversa_id?: string
          entrou_em?: string
          fixada_em?: string | null
          oculta_em?: string | null
          perfil_id?: string
          saiu_em?: string | null
          ultima_atividade_em?: string | null
          ultima_entrega_em?: string | null
          ultima_leitura_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_participantes_adicionado_por_fkey"
            columns: ["adicionado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_participantes_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "chat_conversas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_participantes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      chefao_golpes: {
        Row: {
          acertos: number
          cliques: number
          dano: number
          foto: string | null
          headshots: number
          lotes: number
          lotes_no_teto: number
          motivos: number
          nome: string
          primeiro_em: string
          rodada_id: number
          suspeitas: number
          ultimo_em: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          acertos?: number
          cliques?: number
          dano?: number
          foto?: string | null
          headshots?: number
          lotes?: number
          lotes_no_teto?: number
          motivos?: number
          nome: string
          primeiro_em?: string
          rodada_id: number
          suspeitas?: number
          ultimo_em?: string
          usuario: string
        }
        Update: {
          acertos?: number
          cliques?: number
          dano?: number
          foto?: string | null
          headshots?: number
          lotes?: number
          lotes_no_teto?: number
          motivos?: number
          nome?: string
          primeiro_em?: string
          rodada_id?: number
          suspeitas?: number
          ultimo_em?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "chefao_golpes_rodada_id_fkey"
            columns: ["rodada_id"]
            isOneToOne: false
            referencedRelation: "chefao_rodadas"
            referencedColumns: ["id"]
          },
        ]
      }
      chefao_rodadas: {
        Row: {
          avisado_em: string | null
          cura_ate: string | null
          cura_em: string | null
          cura_semente: number
          cura_vida: number
          curas: number
          derrotado_em: string | null
          expira_em: string
          golpe_final_foto: string | null
          golpe_final_nome: string | null
          golpe_final_por: string | null
          id: number
          situacao: string
          solta_em: string
          solta_por: string | null
          versao: number
          vida: number
          vida_max: number
          vida_por_pessoa: number
        }
        ComputedFields: never
        Insert: {
          avisado_em?: string | null
          cura_ate?: string | null
          cura_em?: string | null
          cura_semente?: number
          cura_vida?: number
          curas?: number
          derrotado_em?: string | null
          expira_em: string
          golpe_final_foto?: string | null
          golpe_final_nome?: string | null
          golpe_final_por?: string | null
          id?: never
          situacao?: string
          solta_em?: string
          solta_por?: string | null
          versao?: number
          vida: number
          vida_max: number
          vida_por_pessoa?: number
        }
        Update: {
          avisado_em?: string | null
          cura_ate?: string | null
          cura_em?: string | null
          cura_semente?: number
          cura_vida?: number
          curas?: number
          derrotado_em?: string | null
          expira_em?: string
          golpe_final_foto?: string | null
          golpe_final_nome?: string | null
          golpe_final_por?: string | null
          id?: never
          situacao?: string
          solta_em?: string
          solta_por?: string | null
          versao?: number
          vida?: number
          vida_max?: number
          vida_por_pessoa?: number
        }
        Relationships: []
      }
      chefona_golpes: {
        Row: {
          acertos: number
          acertos_descartados: number
          cliques: number
          criticos: number
          dano: number
          dano_descartado: number
          foto: string | null
          lotes: number
          lotes_no_teto: number
          motivos: number
          nome: string
          primeiro_em: string
          rodada_id: number
          suspeitas: number
          ultimo_em: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          acertos?: number
          acertos_descartados?: number
          cliques?: number
          criticos?: number
          dano?: number
          dano_descartado?: number
          foto?: string | null
          lotes?: number
          lotes_no_teto?: number
          motivos?: number
          nome: string
          primeiro_em?: string
          rodada_id: number
          suspeitas?: number
          ultimo_em?: string
          usuario: string
        }
        Update: {
          acertos?: number
          acertos_descartados?: number
          cliques?: number
          criticos?: number
          dano?: number
          dano_descartado?: number
          foto?: string | null
          lotes?: number
          lotes_no_teto?: number
          motivos?: number
          nome?: string
          primeiro_em?: string
          rodada_id?: number
          suspeitas?: number
          ultimo_em?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "chefona_golpes_rodada_id_fkey"
            columns: ["rodada_id"]
            isOneToOne: false
            referencedRelation: "chefona_rodadas"
            referencedColumns: ["id"]
          },
        ]
      }
      chefona_lobby: {
        Row: {
          entrou_em: string
          foto: string | null
          nome: string
          rodada_id: number
          setor: string | null
          usuario: string
        }
        ComputedFields: never
        Insert: {
          entrou_em?: string
          foto?: string | null
          nome: string
          rodada_id: number
          setor?: string | null
          usuario: string
        }
        Update: {
          entrou_em?: string
          foto?: string | null
          nome?: string
          rodada_id?: number
          setor?: string | null
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "chefona_lobby_rodada_id_fkey"
            columns: ["rodada_id"]
            isOneToOne: false
            referencedRelation: "chefona_rodadas"
            referencedColumns: ["id"]
          },
        ]
      }
      chefona_rodadas: {
        Row: {
          absorcao: number
          avisado_em: string | null
          cura_em: string | null
          cura_vida: number
          curas: number
          derrotado_em: string | null
          expira_em: string
          golpe_final_foto: string | null
          golpe_final_nome: string | null
          golpe_final_por: string | null
          id: number
          lobby_avisado_em: string | null
          protegida: boolean
          protegida_em: string | null
          situacao: string
          solta_em: string
          solta_por: string | null
          totem_em: string | null
          totem_vida: number
          totens: number
          versao: number
          vida: number
          vida_max: number
          vida_por_pessoa: number
        }
        ComputedFields: never
        Insert: {
          absorcao?: number
          avisado_em?: string | null
          cura_em?: string | null
          cura_vida?: number
          curas?: number
          derrotado_em?: string | null
          expira_em: string
          golpe_final_foto?: string | null
          golpe_final_nome?: string | null
          golpe_final_por?: string | null
          id?: never
          lobby_avisado_em?: string | null
          protegida?: boolean
          protegida_em?: string | null
          situacao?: string
          solta_em?: string
          solta_por?: string | null
          totem_em?: string | null
          totem_vida?: number
          totens?: number
          versao?: number
          vida: number
          vida_max: number
          vida_por_pessoa?: number
        }
        Update: {
          absorcao?: number
          avisado_em?: string | null
          cura_em?: string | null
          cura_vida?: number
          curas?: number
          derrotado_em?: string | null
          expira_em?: string
          golpe_final_foto?: string | null
          golpe_final_nome?: string | null
          golpe_final_por?: string | null
          id?: never
          lobby_avisado_em?: string | null
          protegida?: boolean
          protegida_em?: string | null
          situacao?: string
          solta_em?: string
          solta_por?: string | null
          totem_em?: string | null
          totem_vida?: number
          totens?: number
          versao?: number
          vida?: number
          vida_max?: number
          vida_por_pessoa?: number
        }
        Relationships: []
      }
      chips_fisicos: {
        Row: {
          ativo_acumulado_seg: number
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          etiquetas: string[]
          id: string
          lembrete_ate: string | null
          lembrete_notificado_em: string | null
          lembrete_por: string | null
          lembrete_texto: string | null
          numero: string
          observacao: string | null
          operador_id: string
          operadora: string | null
          prazo_ate: string | null
          prazo_notificado_em: string | null
          status: string
          status_desde: string
          status_por: string | null
          status_por_nome: string | null
        }
        ComputedFields: never
        Insert: {
          ativo_acumulado_seg?: number
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          etiquetas?: string[]
          id?: string
          lembrete_ate?: string | null
          lembrete_notificado_em?: string | null
          lembrete_por?: string | null
          lembrete_texto?: string | null
          numero: string
          observacao?: string | null
          operador_id: string
          operadora?: string | null
          prazo_ate?: string | null
          prazo_notificado_em?: string | null
          status?: string
          status_desde?: string
          status_por?: string | null
          status_por_nome?: string | null
        }
        Update: {
          ativo_acumulado_seg?: number
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          etiquetas?: string[]
          id?: string
          lembrete_ate?: string | null
          lembrete_notificado_em?: string | null
          lembrete_por?: string | null
          lembrete_texto?: string | null
          numero?: string
          observacao?: string | null
          operador_id?: string
          operadora?: string | null
          prazo_ate?: string | null
          prazo_notificado_em?: string | null
          status?: string
          status_desde?: string
          status_por?: string | null
          status_por_nome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chips_fisicos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chips_fisicos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chips_fisicos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chips_fisicos_status_por_fkey"
            columns: ["status_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      comemoracao_gif_buscas: {
        Row: {
          atualizado_em: string
          criado_por: string | null
          empresa_id: string
          resultados: NonNullable<Json>
          termo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_por?: string | null
          empresa_id: string
          resultados?: NonNullable<Json>
          termo: string
        }
        Update: {
          atualizado_em?: string
          criado_por?: string | null
          empresa_id?: string
          resultados?: NonNullable<Json>
          termo?: string
        }
        Relationships: [
          {
            foreignKeyName: "comemoracao_gif_buscas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracao_gif_buscas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      comemoracao_gifs_usados: {
        Row: {
          gif: NonNullable<Json>
          gif_id: string
          usado_em: string
          usos: number
        }
        ComputedFields: never
        Insert: {
          gif: NonNullable<Json>
          gif_id: string
          usado_em?: string
          usos?: number
        }
        Update: {
          gif?: NonNullable<Json>
          gif_id?: string
          usado_em?: string
          usos?: number
        }
        Relationships: []
      }
      comemoracao_homenageados: {
        Row: {
          comemoracao_id: string
          operador_id: string
          setores_escolhidos: string[]
        }
        ComputedFields: never
        Insert: {
          comemoracao_id: string
          operador_id: string
          setores_escolhidos?: string[]
        }
        Update: {
          comemoracao_id?: string
          operador_id?: string
          setores_escolhidos?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "comemoracao_homenageados_comemoracao_id_fkey"
            columns: ["comemoracao_id"]
            isOneToOne: false
            referencedRelation: "comemoracoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracao_homenageados_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      comemoracao_midias: {
        Row: {
          caminho: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          expira_em: string | null
          fixada: boolean
          id: string
          inicio_s: number
          nome: string
          setor_id: string | null
          tipo: string
          trecho_s: number | null
          url: string
        }
        ComputedFields: never
        Insert: {
          caminho: string
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          expira_em?: string | null
          fixada?: boolean
          id?: string
          inicio_s?: number
          nome: string
          setor_id?: string | null
          tipo: string
          trecho_s?: number | null
          url: string
        }
        Update: {
          caminho?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          expira_em?: string | null
          fixada?: boolean
          id?: string
          inicio_s?: number
          nome?: string
          setor_id?: string | null
          tipo?: string
          trecho_s?: number | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "comemoracao_midias_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracao_midias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracao_midias_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      comemoracao_midias_expurgo: {
        Row: {
          bucket: string
          caminho: string
          criado_em: string
          empresa_id: string
          id: string
          removido_em: string | null
        }
        ComputedFields: never
        Insert: {
          bucket?: string
          caminho: string
          criado_em?: string
          empresa_id: string
          id?: string
          removido_em?: string | null
        }
        Update: {
          bucket?: string
          caminho?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          removido_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comemoracao_midias_expurgo_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      comemoracao_parabens: {
        Row: {
          comemoracao_id: string
          criado_em: string
          frase: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          comemoracao_id: string
          criado_em?: string
          frase: string
          usuario_id: string
        }
        Update: {
          comemoracao_id?: string
          criado_em?: string
          frase?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comemoracao_parabens_comemoracao_id_fkey"
            columns: ["comemoracao_id"]
            isOneToOne: false
            referencedRelation: "comemoracoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracao_parabens_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      comemoracoes: {
        Row: {
          alvo_tipo: string
          anim_texto: string
          cancelada_em: string | null
          criado_em: string
          criado_por: string | null
          design: Json | null
          duracao_s: number
          efeito: string
          empresa_id: string
          empresa_inteira: boolean
          equipe_id: string | null
          equipes_alvo: string[]
          finalizada_em: string | null
          gif_midia_id: string | null
          id: string
          inicia_em: string
          layout: NonNullable<Json>
          mensagem: string | null
          modelo: string
          setor_id: string | null
          setores_alvo: string[]
          som: string
          som_midia_id: string | null
          somente_equipe: boolean
          titulo: string
          volume: number
        }
        ComputedFields: never
        Insert: {
          alvo_tipo?: string
          anim_texto?: string
          cancelada_em?: string | null
          criado_em?: string
          criado_por?: string | null
          design?: Json | null
          duracao_s?: number
          efeito?: string
          empresa_id: string
          empresa_inteira?: boolean
          equipe_id?: string | null
          equipes_alvo?: string[]
          finalizada_em?: string | null
          gif_midia_id?: string | null
          id?: string
          inicia_em?: string
          layout?: NonNullable<Json>
          mensagem?: string | null
          modelo?: string
          setor_id?: string | null
          setores_alvo?: string[]
          som?: string
          som_midia_id?: string | null
          somente_equipe?: boolean
          titulo: string
          volume?: number
        }
        Update: {
          alvo_tipo?: string
          anim_texto?: string
          cancelada_em?: string | null
          criado_em?: string
          criado_por?: string | null
          design?: Json | null
          duracao_s?: number
          efeito?: string
          empresa_id?: string
          empresa_inteira?: boolean
          equipe_id?: string | null
          equipes_alvo?: string[]
          finalizada_em?: string | null
          gif_midia_id?: string | null
          id?: string
          inicia_em?: string
          layout?: NonNullable<Json>
          mensagem?: string | null
          modelo?: string
          setor_id?: string | null
          setores_alvo?: string[]
          som?: string
          som_midia_id?: string | null
          somente_equipe?: boolean
          titulo?: string
          volume?: number
        }
        Relationships: [
          {
            foreignKeyName: "comemoracoes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracoes_gif_midia_id_fkey"
            columns: ["gif_midia_id"]
            isOneToOne: false
            referencedRelation: "comemoracao_midias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracoes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comemoracoes_som_midia_id_fkey"
            columns: ["som_midia_id"]
            isOneToOne: false
            referencedRelation: "comemoracao_midias"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_bonus: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          criado_por: string | null
          descricao: string | null
          empresa_id: string
          id: string
          mes: number
          meta_ordem: number | null
          periodo_fim: string | null
          periodo_inicio: string | null
          setor_id: string
          tipo: string
          valor_alvo: number | null
          valor_bonus: number
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          empresa_id: string
          id?: string
          mes: number
          meta_ordem?: number | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          setor_id: string
          tipo: string
          valor_alvo?: number | null
          valor_bonus: number
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          descricao?: string | null
          empresa_id?: string
          id?: string
          mes?: number
          meta_ordem?: number | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          setor_id?: string
          tipo?: string
          valor_alvo?: number | null
          valor_bonus?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissao_bonus_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_bonus_usuarios: {
        Row: {
          bonus_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_id: string
          usuario_id: string
        }
        Update: {
          bonus_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comissao_bonus_usuarios_bonus_id_fkey"
            columns: ["bonus_id"]
            isOneToOne: false
            referencedRelation: "comissao_bonus"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissao_bonus_usuarios_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_config: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          empresa_id: string
          equipe_id: string | null
          grupo_usuarios: boolean
          id: string
          mes: number
          modo_indireta: string
          multiplicador: number | null
          pct_indireta: number | null
          pct_indireta_especial: number | null
          regra_setor: string
          setor_id: string
          setor_meta_confirmada_em: string | null
          setor_meta_confirmada_por: string | null
          setor_meta_confirmada_por_nome: string | null
          subgrupo_id: string | null
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          empresa_id: string
          equipe_id?: string | null
          grupo_usuarios?: boolean
          id?: string
          mes: number
          modo_indireta?: string
          multiplicador?: number | null
          pct_indireta?: number | null
          pct_indireta_especial?: number | null
          regra_setor?: string
          setor_id: string
          setor_meta_confirmada_em?: string | null
          setor_meta_confirmada_por?: string | null
          setor_meta_confirmada_por_nome?: string | null
          subgrupo_id?: string | null
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          empresa_id?: string
          equipe_id?: string | null
          grupo_usuarios?: boolean
          id?: string
          mes?: number
          modo_indireta?: string
          multiplicador?: number | null
          pct_indireta?: number | null
          pct_indireta_especial?: number | null
          regra_setor?: string
          setor_id?: string
          setor_meta_confirmada_em?: string | null
          setor_meta_confirmada_por?: string | null
          setor_meta_confirmada_por_nome?: string | null
          subgrupo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comissao_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissao_config_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_config_usuarios: {
        Row: {
          ano: number
          config_id: string
          empresa_id: string
          mes: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          config_id: string
          empresa_id: string
          mes: number
          usuario_id: string
        }
        Update: {
          ano?: number
          config_id?: string
          empresa_id?: string
          mes?: number
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comissao_config_usuarios_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "comissao_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissao_config_usuarios_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_faixas: {
        Row: {
          config_id: string
          id: string
          ordem: number
          pct: number
          pct_especial: number | null
        }
        ComputedFields: never
        Insert: {
          config_id: string
          id?: string
          ordem: number
          pct: number
          pct_especial?: number | null
        }
        Update: {
          config_id?: string
          id?: string
          ordem?: number
          pct?: number
          pct_especial?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "comissao_faixas_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "comissao_config"
            referencedColumns: ["id"]
          },
        ]
      }
      composicao_mes: {
        Row: {
          ativo: boolean | null
          cargo: string | null
          conta_no_recebimento: boolean | null
          criado_em: string
          desligado_em: string | null
          email: string | null
          empresa_id: string
          equipe_id: string | null
          equipe_nome: string | null
          equipes_clone: string[]
          foto_url: string | null
          mes: string
          nome: string | null
          operador_id: string
          robo: boolean | null
          setor_id: string | null
          situacao: string
          subgrupo_id: string | null
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          cargo?: string | null
          conta_no_recebimento?: boolean | null
          criado_em?: string
          desligado_em?: string | null
          email?: string | null
          empresa_id: string
          equipe_id?: string | null
          equipe_nome?: string | null
          equipes_clone?: string[]
          foto_url?: string | null
          mes: string
          nome?: string | null
          operador_id: string
          robo?: boolean | null
          setor_id?: string | null
          situacao?: string
          subgrupo_id?: string | null
          usuario?: string | null
        }
        Update: {
          ativo?: boolean | null
          cargo?: string | null
          conta_no_recebimento?: boolean | null
          criado_em?: string
          desligado_em?: string | null
          email?: string | null
          empresa_id?: string
          equipe_id?: string | null
          equipe_nome?: string | null
          equipes_clone?: string[]
          foto_url?: string | null
          mes?: string
          nome?: string | null
          operador_id?: string
          robo?: boolean | null
          setor_id?: string | null
          situacao?: string
          subgrupo_id?: string | null
          usuario?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "composicao_mes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      composicao_mes_config: {
        Row: {
          cargos: NonNullable<Json>
          carteiras: NonNullable<Json>
          criado_em: string
          direto_extra: NonNullable<Json>
          empresa_config: NonNullable<Json>
          empresa_id: string
          mes: string
          pix_bonus: NonNullable<Json>
          pix_config: NonNullable<Json>
          ranking: NonNullable<Json>
          rh_setores: NonNullable<Json>
          subgrupos: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cargos?: NonNullable<Json>
          carteiras?: NonNullable<Json>
          criado_em?: string
          direto_extra?: NonNullable<Json>
          empresa_config?: NonNullable<Json>
          empresa_id: string
          mes: string
          pix_bonus?: NonNullable<Json>
          pix_config?: NonNullable<Json>
          ranking?: NonNullable<Json>
          rh_setores?: NonNullable<Json>
          subgrupos?: NonNullable<Json>
        }
        Update: {
          cargos?: NonNullable<Json>
          carteiras?: NonNullable<Json>
          criado_em?: string
          direto_extra?: NonNullable<Json>
          empresa_config?: NonNullable<Json>
          empresa_id?: string
          mes?: string
          pix_bonus?: NonNullable<Json>
          pix_config?: NonNullable<Json>
          ranking?: NonNullable<Json>
          rh_setores?: NonNullable<Json>
          subgrupos?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "composicao_mes_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      composicao_mes_equipe: {
        Row: {
          empresa_id: string
          equipe_id: string
          mes: string
          nome: string
          setor_id: string | null
          treinamento: boolean | null
          treinamento_inicio: string | null
        }
        ComputedFields: never
        Insert: {
          empresa_id: string
          equipe_id: string
          mes: string
          nome: string
          setor_id?: string | null
          treinamento?: boolean | null
          treinamento_inicio?: string | null
        }
        Update: {
          empresa_id?: string
          equipe_id?: string
          mes?: string
          nome?: string
          setor_id?: string | null
          treinamento?: boolean | null
          treinamento_inicio?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "composicao_mes_equipe_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      composicao_mes_lider: {
        Row: {
          criado_em: string
          empresa_id: string
          equipe_id: string
          lider_id: string
          mes: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          empresa_id: string
          equipe_id: string
          lider_id: string
          mes: string
          ordem?: number
        }
        Update: {
          criado_em?: string
          empresa_id?: string
          equipe_id?: string
          lider_id?: string
          mes?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "composicao_mes_lider_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      composicao_mes_setor: {
        Row: {
          alternativo: boolean | null
          ativo: boolean | null
          cidade_id: string | null
          criado_em: string
          empresa_id: string
          mes: string
          nome: string
          regra: string | null
          setor_id: string
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          alternativo?: boolean | null
          ativo?: boolean | null
          cidade_id?: string | null
          criado_em?: string
          empresa_id: string
          mes: string
          nome: string
          regra?: string | null
          setor_id: string
          tipo?: string | null
        }
        Update: {
          alternativo?: boolean | null
          ativo?: boolean | null
          cidade_id?: string | null
          criado_em?: string
          empresa_id?: string
          mes?: string
          nome?: string
          regra?: string | null
          setor_id?: string
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "composicao_mes_setor_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      contribuicao_receptivo: {
        Row: {
          acumulado: number
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          empresa_id: string
          id: string
          mes: string
          meta: number
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          acumulado?: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          empresa_id: string
          id?: string
          mes: string
          meta?: number
          setor_id: string
        }
        Update: {
          acumulado?: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          empresa_id?: string
          id?: string
          mes?: string
          meta?: number
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contribuicao_receptivo_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contribuicao_receptivo_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contribuicao_receptivo_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      corrida_divulgacao_alvos: {
        Row: {
          divulgacao_id: number
          fechado_em: string | null
          usuario: string
        }
        ComputedFields: never
        Insert: {
          divulgacao_id: number
          fechado_em?: string | null
          usuario: string
        }
        Update: {
          divulgacao_id?: number
          fechado_em?: string | null
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrida_divulgacao_alvos_divulgacao_id_fkey"
            columns: ["divulgacao_id"]
            isOneToOne: false
            referencedRelation: "corrida_divulgacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      corrida_divulgacoes: {
        Row: {
          categoria: string
          criada_em: string
          criada_por: string | null
          expira_em: string
          id: number
          mensagem: string
          premio: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          criada_em?: string
          criada_por?: string | null
          expira_em: string
          id?: number
          mensagem: string
          premio?: string | null
          titulo: string
        }
        Update: {
          categoria?: string
          criada_em?: string
          criada_por?: string | null
          expira_em?: string
          id?: number
          mensagem?: string
          premio?: string | null
          titulo?: string
        }
        Relationships: []
      }
      corrida_enquete_votos: {
        Row: {
          categoria: string
          enquete_id: number
          usuario: string
          votou_em: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          enquete_id: number
          usuario: string
          votou_em?: string
        }
        Update: {
          categoria?: string
          enquete_id?: number
          usuario?: string
          votou_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrida_enquete_votos_enquete_id_fkey"
            columns: ["enquete_id"]
            isOneToOne: false
            referencedRelation: "corrida_enquetes"
            referencedColumns: ["id"]
          },
        ]
      }
      corrida_enquetes: {
        Row: {
          criada_em: string
          criada_por: string | null
          empate: boolean | null
          encerra_em: string
          fechada_em: string | null
          forcada: string | null
          id: number
          vencedora: string | null
          votantes: string[]
          votos_bichinhos: number | null
          votos_cavalos: number | null
          votos_reais: Json | null
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          criada_por?: string | null
          empate?: boolean | null
          encerra_em: string
          fechada_em?: string | null
          forcada?: string | null
          id?: number
          vencedora?: string | null
          votantes: string[]
          votos_bichinhos?: number | null
          votos_cavalos?: number | null
          votos_reais?: Json | null
        }
        Update: {
          criada_em?: string
          criada_por?: string | null
          empate?: boolean | null
          encerra_em?: string
          fechada_em?: string | null
          forcada?: string | null
          id?: number
          vencedora?: string | null
          votantes?: string[]
          votos_bichinhos?: number | null
          votos_cavalos?: number | null
          votos_reais?: Json | null
        }
        Relationships: []
      }
      corrida_guerra: {
        Row: {
          alvo: number | null
          avisado_em: string
          caiu_em: string | null
          calculado_em: string
          cavalos: number | null
          comecou_em: string | null
          corrida_id: number
          cura_em: string | null
          cura_total: number
          cura_vida: number | null
          curas: number
          expira_em: string | null
          ligada_em: string
          pessoas: number
          pressao: number
          ritmo: number
          sobrou_em: string | null
          solta_em: string | null
          versao: number
          vida: number | null
          vida_max: number | null
        }
        ComputedFields: never
        Insert: {
          alvo?: number | null
          avisado_em?: string
          caiu_em?: string | null
          calculado_em?: string
          cavalos?: number | null
          comecou_em?: string | null
          corrida_id: number
          cura_em?: string | null
          cura_total?: number
          cura_vida?: number | null
          curas?: number
          expira_em?: string | null
          ligada_em?: string
          pessoas?: number
          pressao?: number
          ritmo?: number
          sobrou_em?: string | null
          solta_em?: string | null
          versao?: number
          vida?: number | null
          vida_max?: number | null
        }
        Update: {
          alvo?: number | null
          avisado_em?: string
          caiu_em?: string | null
          calculado_em?: string
          cavalos?: number | null
          comecou_em?: string | null
          corrida_id?: number
          cura_em?: string | null
          cura_total?: number
          cura_vida?: number | null
          curas?: number
          expira_em?: string | null
          ligada_em?: string
          pessoas?: number
          pressao?: number
          ritmo?: number
          sobrou_em?: string | null
          solta_em?: string | null
          versao?: number
          vida?: number | null
          vida_max?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "corrida_guerra_corrida_id_fkey"
            columns: ["corrida_id"]
            isOneToOne: true
            referencedRelation: "corridas"
            referencedColumns: ["id"]
          },
        ]
      }
      corrida_guerra_golpes: {
        Row: {
          atacou_em: string | null
          cliques: number
          corrida_id: number
          dano: number
          efetivo: number
          golpeou_em: string | null
          usuario: string
        }
        ComputedFields: never
        Insert: {
          atacou_em?: string | null
          cliques?: number
          corrida_id: number
          dano?: number
          efetivo?: number
          golpeou_em?: string | null
          usuario: string
        }
        Update: {
          atacou_em?: string | null
          cliques?: number
          corrida_id?: number
          dano?: number
          efetivo?: number
          golpeou_em?: string | null
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrida_guerra_golpes_corrida_id_fkey"
            columns: ["corrida_id"]
            isOneToOne: false
            referencedRelation: "corridas"
            referencedColumns: ["id"]
          },
        ]
      }
      corrida_pessoas: {
        Row: {
          assiste: boolean
          avulso: boolean
          corre: boolean
          corrida_id: number
          entrou_em: string | null
          escolha: number | null
          escolhida_em: string | null
          foto: string | null
          nome: string
          palpite: string | null
          palpite_em: string | null
          setor: string | null
          usuario: string
          fn_corrida_pessoa_json: Json | null
        }
        ComputedFields: "fn_corrida_pessoa_json"
        Insert: {
          assiste?: boolean
          avulso?: boolean
          corre?: boolean
          corrida_id: number
          entrou_em?: string | null
          escolha?: number | null
          escolhida_em?: string | null
          foto?: string | null
          nome: string
          palpite?: string | null
          palpite_em?: string | null
          setor?: string | null
          usuario: string
        }
        Update: {
          assiste?: boolean
          avulso?: boolean
          corre?: boolean
          corrida_id?: number
          entrou_em?: string | null
          escolha?: number | null
          escolhida_em?: string | null
          foto?: string | null
          nome?: string
          palpite?: string | null
          palpite_em?: string | null
          setor?: string | null
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrida_pessoas_corrida_id_fkey"
            columns: ["corrida_id"]
            isOneToOne: false
            referencedRelation: "corridas"
            referencedColumns: ["id"]
          },
        ]
      }
      corrida_torcida: {
        Row: {
          alvo: string | null
          barulho: number
          corrida_id: number
          emoji: string | null
          emoji_em: string | null
          torceu_em: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          alvo?: string | null
          barulho?: number
          corrida_id: number
          emoji?: string | null
          emoji_em?: string | null
          torceu_em?: string
          usuario: string
        }
        Update: {
          alvo?: string | null
          barulho?: number
          corrida_id?: number
          emoji?: string | null
          emoji_em?: string | null
          torceu_em?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrida_torcida_corrida_id_fkey"
            columns: ["corrida_id"]
            isOneToOne: false
            referencedRelation: "corridas"
            referencedColumns: ["id"]
          },
        ]
      }
      corrida_torcida_envio: {
        Row: {
          corrida_id: number
          enviado_em: string
        }
        ComputedFields: never
        Insert: {
          corrida_id: number
          enviado_em: string
        }
        Update: {
          corrida_id?: number
          enviado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrida_torcida_envio_corrida_id_fkey"
            columns: ["corrida_id"]
            isOneToOne: true
            referencedRelation: "corridas"
            referencedColumns: ["id"]
          },
        ]
      }
      corridas: {
        Row: {
          aberta_em: string | null
          categoria: string
          criada_em: string
          criada_por: string | null
          encerrada_em: string | null
          estado: string
          gravacao: Json | null
          gravada_em: string | null
          id: number
          inicia_em: string | null
          lobby_avisado_em: string | null
          nome: string
          premio: string | null
          tema: string
          vencedor: string | null
          vencedor_nome: string | null
          versao: number
        }
        ComputedFields: never
        Insert: {
          aberta_em?: string | null
          categoria?: string
          criada_em?: string
          criada_por?: string | null
          encerrada_em?: string | null
          estado?: string
          gravacao?: Json | null
          gravada_em?: string | null
          id?: number
          inicia_em?: string | null
          lobby_avisado_em?: string | null
          nome?: string
          premio?: string | null
          tema?: string
          vencedor?: string | null
          vencedor_nome?: string | null
          versao?: number
        }
        Update: {
          aberta_em?: string | null
          categoria?: string
          criada_em?: string
          criada_por?: string | null
          encerrada_em?: string | null
          estado?: string
          gravacao?: Json | null
          gravada_em?: string | null
          id?: number
          inicia_em?: string | null
          lobby_avisado_em?: string | null
          nome?: string
          premio?: string | null
          tema?: string
          vencedor?: string | null
          vencedor_nome?: string | null
          versao?: number
        }
        Relationships: []
      }
      cracha_pedido_config: {
        Row: {
          id: number
          ligado: boolean
          mudado_em: string | null
          mudado_por: string | null
          mudado_por_nome: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          ligado?: boolean
          mudado_em?: string | null
          mudado_por?: string | null
          mudado_por_nome?: string | null
        }
        Update: {
          id?: number
          ligado?: boolean
          mudado_em?: string | null
          mudado_por?: string | null
          mudado_por_nome?: string | null
        }
        Relationships: []
      }
      cracha_pedido_respostas: {
        Row: {
          cargo: string | null
          empresa_id: string | null
          empresa_nome: string | null
          nome: string | null
          respondida_em: string
          setor_id: string | null
          setor_nome: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          empresa_id?: string | null
          empresa_nome?: string | null
          nome?: string | null
          respondida_em?: string
          setor_id?: string | null
          setor_nome?: string | null
          usuario_id: string
        }
        Update: {
          cargo?: string | null
          empresa_id?: string | null
          empresa_nome?: string | null
          nome?: string | null
          respondida_em?: string
          setor_id?: string | null
          setor_nome?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cracha_pedido_respostas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      creators_lab_fliperama: {
        Row: {
          duracao_ms: number | null
          finalizado_em: string | null
          iniciado_em: string
          pontos: number
          usuario_id: string
          venceu: boolean
          vidas_usadas: number
        }
        ComputedFields: never
        Insert: {
          duracao_ms?: number | null
          finalizado_em?: string | null
          iniciado_em?: string
          pontos?: number
          usuario_id: string
          venceu?: boolean
          vidas_usadas?: number
        }
        Update: {
          duracao_ms?: number | null
          finalizado_em?: string | null
          iniciado_em?: string
          pontos?: number
          usuario_id?: string
          venceu?: boolean
          vidas_usadas?: number
        }
        Relationships: [
          {
            foreignKeyName: "creators_lab_fliperama_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      creators_lab_progresso: {
        Row: {
          atualizado_em: string
          descoberto_em: string
          elegivel_painel: boolean
          progresso: NonNullable<Json>
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          descoberto_em?: string
          elegivel_painel?: boolean
          progresso?: NonNullable<Json>
          usuario_id: string
        }
        Update: {
          atualizado_em?: string
          descoberto_em?: string
          elegivel_painel?: boolean
          progresso?: NonNullable<Json>
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creators_lab_progresso_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_cobranca: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          dias: string[]
          empresa_id: string
          fonte: string
          grupos_avulsos: string[]
          id: string
          liberado: boolean
          liberado_em: string | null
          liberado_por: string | null
          meta_geral: number
          premio_dia: string | null
          premio_hora: string
          premio_requisito: string
          regra_medias: number
          regra_medias_maior: number
          regra_premio: string
          regra_premio_maior: string
          subtitulo: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          dias: string[]
          empresa_id: string
          fonte?: string
          grupos_avulsos?: string[]
          id?: string
          liberado?: boolean
          liberado_em?: string | null
          liberado_por?: string | null
          meta_geral: number
          premio_dia?: string | null
          premio_hora?: string
          premio_requisito?: string
          regra_medias?: number
          regra_medias_maior?: number
          regra_premio?: string
          regra_premio_maior?: string
          subtitulo?: string
          titulo?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          dias?: string[]
          empresa_id?: string
          fonte?: string
          grupos_avulsos?: string[]
          id?: string
          liberado?: boolean
          liberado_em?: string | null
          liberado_por?: string | null
          meta_geral?: number
          premio_dia?: string | null
          premio_hora?: string
          premio_requisito?: string
          regra_medias?: number
          regra_medias_maior?: number
          regra_premio?: string
          regra_premio_maior?: string
          subtitulo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafio_cobranca_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_liberado_por_fkey"
            columns: ["liberado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_cobranca_aberturas: {
        Row: {
          aberta_em: string
          desafio_id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          aberta_em?: string
          desafio_id: string
          perfil_id: string
        }
        Update: {
          aberta_em?: string
          desafio_id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafio_cobranca_aberturas_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_cobranca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_aberturas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_cobranca_ajustes: {
        Row: {
          criado_em: string
          criado_por: string | null
          desafio_id: string
          dia: string
          id: string
          motivo: string
          removido_em: string | null
          removido_por: string | null
          setor_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          desafio_id: string
          dia: string
          id?: string
          motivo?: string
          removido_em?: string | null
          removido_por?: string | null
          setor_id?: string | null
          valor: number
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          desafio_id?: string
          dia?: string
          id?: string
          motivo?: string
          removido_em?: string | null
          removido_por?: string | null
          setor_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "desafio_cobranca_ajustes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_ajustes_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_cobranca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_ajustes_removido_por_fkey"
            columns: ["removido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_ajustes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_cobranca_leituras: {
        Row: {
          cod_grupo_filtro: string
          desafio_id: string
          dia: string
          id: number
          lido_em: string
          lote_id: string | null
          nome_grupo_filtro: string
          pagamentos: number
          setor_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          cod_grupo_filtro: string
          desafio_id: string
          dia: string
          id?: never
          lido_em: string
          lote_id?: string | null
          nome_grupo_filtro?: string
          pagamentos?: number
          setor_id?: string | null
          valor?: number
        }
        Update: {
          cod_grupo_filtro?: string
          desafio_id?: string
          dia?: string
          id?: never
          lido_em?: string
          lote_id?: string | null
          nome_grupo_filtro?: string
          pagamentos?: number
          setor_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "desafio_cobranca_leituras_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_cobranca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_leituras_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_cobranca_setores: {
        Row: {
          desafio_id: string
          setor_id: string
          soma: boolean
          ve: boolean
        }
        ComputedFields: never
        Insert: {
          desafio_id: string
          setor_id: string
          soma?: boolean
          ve?: boolean
        }
        Update: {
          desafio_id?: string
          setor_id?: string
          soma?: boolean
          ve?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "desafio_cobranca_setores_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_cobranca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_cobranca_setores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          calculado_em: string | null
          calculado_lote: string | null
          criado_em: string
          cupom_ativo: boolean
          cupom_fim: string | null
          cupom_inicio: string | null
          cupom_pix: number
          cupom_premio: string
          empresa_id: string
          faixas: NonNullable<Json>
          fechado_em: string | null
          fechado_por: string | null
          fim: string
          id: string
          inicio: string
          liberado: boolean
          liberado_em: string | null
          liberado_por: string | null
          medias: number
          premio_nome: string
          sorteio_por_cupom: boolean
          titulo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          calculado_em?: string | null
          calculado_lote?: string | null
          criado_em?: string
          cupom_ativo?: boolean
          cupom_fim?: string | null
          cupom_inicio?: string | null
          cupom_pix?: number
          cupom_premio?: string
          empresa_id: string
          faixas?: NonNullable<Json>
          fechado_em?: string | null
          fechado_por?: string | null
          fim: string
          id?: string
          inicio: string
          liberado?: boolean
          liberado_em?: string | null
          liberado_por?: string | null
          medias?: number
          premio_nome?: string
          sorteio_por_cupom?: boolean
          titulo?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          calculado_em?: string | null
          calculado_lote?: string | null
          criado_em?: string
          cupom_ativo?: boolean
          cupom_fim?: string | null
          cupom_inicio?: string | null
          cupom_pix?: number
          cupom_premio?: string
          empresa_id?: string
          faixas?: NonNullable<Json>
          fechado_em?: string | null
          fechado_por?: string | null
          fim?: string
          id?: string
          inicio?: string
          liberado?: boolean
          liberado_em?: string | null
          liberado_por?: string | null
          medias?: number
          premio_nome?: string
          sorteio_por_cupom?: boolean
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_fechado_por_fkey"
            columns: ["fechado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_liberado_por_fkey"
            columns: ["liberado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale_resultado: {
        Row: {
          bateu: boolean
          cupons: number
          desafio_id: string
          equipe_nome: string | null
          feito: number
          gravado_em: string
          gravado_por: string | null
          medias: number
          meta: number | null
          nome: string
          perfil_id: string
          pix_pendentes: number
          ranking_posicao: number | null
          setor_id: string | null
          setor_nome: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          bateu?: boolean
          cupons?: number
          desafio_id: string
          equipe_nome?: string | null
          feito?: number
          gravado_em?: string
          gravado_por?: string | null
          medias?: number
          meta?: number | null
          nome: string
          perfil_id: string
          pix_pendentes?: number
          ranking_posicao?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          valor?: number
        }
        Update: {
          bateu?: boolean
          cupons?: number
          desafio_id?: string
          equipe_nome?: string | null
          feito?: number
          gravado_em?: string
          gravado_por?: string | null
          medias?: number
          meta?: number | null
          nome?: string
          perfil_id?: string
          pix_pendentes?: number
          ranking_posicao?: number | null
          setor_id?: string | null
          setor_nome?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_resultado_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_vale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_resultado_gravado_por_fkey"
            columns: ["gravado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale_setores: {
        Row: {
          cupom_ranking_qtd: number
          cupom_regra: string
          desafio_id: string
          meta_auto: number | null
          participa: boolean
          pct_auto: number | null
          pct_manual: number | null
          recebido_auto: number | null
          setor_id: string
          sorteio_qtd: number
        }
        ComputedFields: never
        Insert: {
          cupom_ranking_qtd?: number
          cupom_regra?: string
          desafio_id: string
          meta_auto?: number | null
          participa?: boolean
          pct_auto?: number | null
          pct_manual?: number | null
          recebido_auto?: number | null
          setor_id: string
          sorteio_qtd?: number
        }
        Update: {
          cupom_ranking_qtd?: number
          cupom_regra?: string
          desafio_id?: string
          meta_auto?: number | null
          participa?: boolean
          pct_auto?: number | null
          pct_manual?: number | null
          recebido_auto?: number | null
          setor_id?: string
          sorteio_qtd?: number
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_setores_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_vale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_setores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale_show: {
        Row: {
          criado_em: string
          criado_por: string | null
          desafio_id: string
          encerrado_em: string | null
          estado: string
          extras: string[]
          ganhadores: Json | null
          id: number
          qtd: number
          refazer: boolean
          revela_em: string | null
          revelado_em: string | null
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          desafio_id: string
          encerrado_em?: string | null
          estado?: string
          extras?: string[]
          ganhadores?: Json | null
          id?: number
          qtd: number
          refazer?: boolean
          revela_em?: string | null
          revelado_em?: string | null
          setor_id: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          desafio_id?: string
          encerrado_em?: string | null
          estado?: string
          extras?: string[]
          ganhadores?: Json | null
          id?: number
          qtd?: number
          refazer?: boolean
          revela_em?: string | null
          revelado_em?: string | null
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_show_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_show_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_vale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_show_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale_show_concorrentes: {
        Row: {
          chances: number
          cupons: number
          extra: boolean
          foto: string | null
          nome: string
          perfil_id: string
          show_id: number
        }
        ComputedFields: never
        Insert: {
          chances: number
          cupons: number
          extra?: boolean
          foto?: string | null
          nome: string
          perfil_id: string
          show_id: number
        }
        Update: {
          chances?: number
          cupons?: number
          extra?: boolean
          foto?: string | null
          nome?: string
          perfil_id?: string
          show_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_show_concorrentes_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "desafio_vale_show"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale_show_plateia: {
        Row: {
          perfil_id: string
          show_id: number
        }
        ComputedFields: never
        Insert: {
          perfil_id: string
          show_id: number
        }
        Update: {
          perfil_id?: string
          show_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_show_plateia_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "desafio_vale_show"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale_sorteio: {
        Row: {
          chances: number
          chances_total: number
          concorrentes: number
          cupons: number
          desafio_id: string
          nome: string
          perfil_id: string
          posicao: number
          setor_id: string
          sorteado_em: string
          sorteado_por: string | null
        }
        ComputedFields: never
        Insert: {
          chances: number
          chances_total: number
          concorrentes: number
          cupons: number
          desafio_id: string
          nome: string
          perfil_id: string
          posicao: number
          setor_id: string
          sorteado_em?: string
          sorteado_por?: string | null
        }
        Update: {
          chances?: number
          chances_total?: number
          concorrentes?: number
          cupons?: number
          desafio_id?: string
          nome?: string
          perfil_id?: string
          posicao?: number
          setor_id?: string
          sorteado_em?: string
          sorteado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_sorteio_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_vale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_sorteio_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_sorteio_sorteado_por_fkey"
            columns: ["sorteado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_vale_vistos: {
        Row: {
          desafio_id: string
          perfil_id: string
          visto_em: string
        }
        ComputedFields: never
        Insert: {
          desafio_id: string
          perfil_id: string
          visto_em?: string
        }
        Update: {
          desafio_id?: string
          perfil_id?: string
          visto_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafio_vale_vistos_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafio_vale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_vale_vistos_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      desafios: {
        Row: {
          arte_caminho: string | null
          arte_url: string | null
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_fim: string
          data_inicio: string
          descricao: string | null
          empresa_id: string
          empresas: string[]
          id: string
          midia_caminho: string | null
          midia_url: string | null
          nome: string
          premio: string | null
          regra: NonNullable<Json>
          setor_id: string | null
          status: string
          tipo: string
          visibilidade: string
          visual: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          arte_caminho?: string | null
          arte_url?: string | null
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          data_fim: string
          data_inicio: string
          descricao?: string | null
          empresa_id: string
          empresas?: string[]
          id?: string
          midia_caminho?: string | null
          midia_url?: string | null
          nome: string
          premio?: string | null
          regra?: NonNullable<Json>
          setor_id?: string | null
          status?: string
          tipo?: string
          visibilidade?: string
          visual?: NonNullable<Json>
        }
        Update: {
          arte_caminho?: string | null
          arte_url?: string | null
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          data_fim?: string
          data_inicio?: string
          descricao?: string | null
          empresa_id?: string
          empresas?: string[]
          id?: string
          midia_caminho?: string | null
          midia_url?: string | null
          nome?: string
          premio?: string | null
          regra?: NonNullable<Json>
          setor_id?: string | null
          status?: string
          tipo?: string
          visibilidade?: string
          visual?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "desafios_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafios_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      desafios_setores: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          setor_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafios_setores_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafios_setores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafios_setores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      despedida_config: {
        Row: {
          atualizado_em: string
          estado: string
          id: number
          novo_link: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          estado?: string
          id?: number
          novo_link?: string
        }
        Update: {
          atualizado_em?: string
          estado?: string
          id?: number
          novo_link?: string
        }
        Relationships: []
      }
      despedida_curtidas: {
        Row: {
          criado_em: string
          dispositivo: string
          post: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          dispositivo: string
          post: string
        }
        Update: {
          criado_em?: string
          dispositivo?: string
          post?: string
        }
        Relationships: []
      }
      diario_recebimentos: {
        Row: {
          acordo_codigo: string | null
          chave_unica: string
          cliente_codigo: string | null
          data_pagamento: string | null
          dia_referencia: string
          empresa_id: string
          forma_pagamento: string
          id: string
          id_baixa: string | null
          import_index: number
          importado_em: string
          importado_por_id: string | null
          instituicao: string | null
          lote_id: string
          nome_cliente: string | null
          operador_id: string | null
          operador_usuario: string
          prox_contato: string | null
          setor_id: string | null
          tabulacao: string | null
          valor_recebido: number
          visto: boolean
        }
        ComputedFields: never
        Insert: {
          acordo_codigo?: string | null
          chave_unica: string
          cliente_codigo?: string | null
          data_pagamento?: string | null
          dia_referencia: string
          empresa_id: string
          forma_pagamento?: string
          id?: string
          id_baixa?: string | null
          import_index?: number
          importado_em?: string
          importado_por_id?: string | null
          instituicao?: string | null
          lote_id: string
          nome_cliente?: string | null
          operador_id?: string | null
          operador_usuario: string
          prox_contato?: string | null
          setor_id?: string | null
          tabulacao?: string | null
          valor_recebido?: number
          visto?: boolean
        }
        Update: {
          acordo_codigo?: string | null
          chave_unica?: string
          cliente_codigo?: string | null
          data_pagamento?: string | null
          dia_referencia?: string
          empresa_id?: string
          forma_pagamento?: string
          id?: string
          id_baixa?: string | null
          import_index?: number
          importado_em?: string
          importado_por_id?: string | null
          instituicao?: string | null
          lote_id?: string
          nome_cliente?: string | null
          operador_id?: string | null
          operador_usuario?: string
          prox_contato?: string | null
          setor_id?: string | null
          tabulacao?: string | null
          valor_recebido?: number
          visto?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "diario_recebimentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diario_recebimentos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diario_recebimentos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      direto_extra_config: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          empresa_id: string
          escopo: string
          id: string
          referencia_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          empresa_id: string
          escopo: string
          id?: string
          referencia_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          empresa_id?: string
          escopo?: string
          id?: string
          referencia_id?: string
        }
        Relationships: []
      }
      documentos_lgpd: {
        Row: {
          atualizado_em: string
          conteudo: string
          criado_em: string
          empresa_id: string | null
          id: string
          tipo: string
          titulo: string
          versao: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          conteudo: string
          criado_em?: string
          empresa_id?: string | null
          id?: string
          tipo: string
          titulo: string
          versao?: string
        }
        Update: {
          atualizado_em?: string
          conteudo?: string
          criado_em?: string
          empresa_id?: string | null
          id?: string
          tipo?: string
          titulo?: string
          versao?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_lgpd_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      elite_plantao: {
        Row: {
          criado_em: string
          empresa_id: string
          ordem: number
          perfil_id: string
          plantao: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          empresa_id: string
          ordem?: number
          perfil_id: string
          plantao: string
        }
        Update: {
          criado_em?: string
          empresa_id?: string
          ordem?: number
          perfil_id?: string
          plantao?: string
        }
        Relationships: [
          {
            foreignKeyName: "elite_plantao_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elite_plantao_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      elite_plantao_escala: {
        Row: {
          criado_em: string
          desde: string
          empresa_id: string
          ordem: number
          perfil_id: string
          plantao: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          desde: string
          empresa_id: string
          ordem?: number
          perfil_id: string
          plantao: string
        }
        Update: {
          criado_em?: string
          desde?: string
          empresa_id?: string
          ordem?: number
          perfil_id?: string
          plantao?: string
        }
        Relationships: [
          {
            foreignKeyName: "elite_plantao_escala_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elite_plantao_escala_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      empresas: {
        Row: {
          ativo: boolean
          atualizado_em: string
          config: Json | null
          criado_em: string
          id: string
          nome: string
          produto: string
          slug: string
          variante: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          config?: Json | null
          criado_em?: string
          id?: string
          nome: string
          produto: string
          slug: string
          variante?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          config?: Json | null
          criado_em?: string
          id?: string
          nome?: string
          produto?: string
          slug?: string
          variante?: string | null
        }
        Relationships: []
      }
      equipe_lideres: {
        Row: {
          criado_em: string
          criado_por: string | null
          empresa_id: string
          equipe_id: string
          id: string
          lider_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          equipe_id: string
          id?: string
          lider_id: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          equipe_id?: string
          id?: string
          lider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipe_lideres_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_lideres_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_lideres_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_lideres_lider_id_fkey"
            columns: ["lider_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      equipe_membros: {
        Row: {
          conta_recebimento: boolean
          criado_em: string
          empresa_id: string
          equipe_id: string
          papel: string
          pessoa_id: string
        }
        ComputedFields: never
        Insert: {
          conta_recebimento?: boolean
          criado_em?: string
          empresa_id: string
          equipe_id: string
          papel: string
          pessoa_id: string
        }
        Update: {
          conta_recebimento?: boolean
          criado_em?: string
          empresa_id?: string
          equipe_id?: string
          papel?: string
          pessoa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipe_membros_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_membros_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_membros_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      equipe_operadores_clones: {
        Row: {
          conta_recebimento: boolean
          criado_em: string
          criado_por: string | null
          empresa_id: string
          equipe_id: string
          id: string
          operador_id: string
        }
        ComputedFields: never
        Insert: {
          conta_recebimento?: boolean
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          equipe_id: string
          id?: string
          operador_id: string
        }
        Update: {
          conta_recebimento?: boolean
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          equipe_id?: string
          id?: string
          operador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipe_operadores_clones_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_operadores_clones_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_operadores_clones_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_operadores_clones_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      equipe_subgrupos: {
        Row: {
          criado_em: string
          criado_por: string | null
          empresa_id: string
          equipe_id: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          equipe_id: string
          id?: string
          nome: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          equipe_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipe_subgrupos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_subgrupos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipe_subgrupos_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
        ]
      }
      equipes: {
        Row: {
          created_at: string | null
          empresa_id: string
          id: string
          nome: string
          setor_id: string
          treinamento: boolean
          treinamento_inicio: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          empresa_id: string
          id?: string
          nome: string
          setor_id: string
          treinamento?: boolean
          treinamento_inicio?: string | null
        }
        Update: {
          created_at?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          setor_id?: string
          treinamento?: boolean
          treinamento_inicio?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipes_setor_da_empresa_fkey"
            columns: ["setor_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id", "empresa_id"]
          },
          {
            foreignKeyName: "equipes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      fechamento_mes: {
        Row: {
          empresa_id: string
          hash: string
          mes: string
          motivo: string | null
          origem: string
          resumo: NonNullable<Json>
          selado_em: string
          selado_por: string | null
          selado_por_nome: string | null
          versao: number
        }
        ComputedFields: never
        Insert: {
          empresa_id: string
          hash: string
          mes: string
          motivo?: string | null
          origem: string
          resumo?: NonNullable<Json>
          selado_em?: string
          selado_por?: string | null
          selado_por_nome?: string | null
          versao: number
        }
        Update: {
          empresa_id?: string
          hash?: string
          mes?: string
          motivo?: string | null
          origem?: string
          resumo?: NonNullable<Json>
          selado_em?: string
          selado_por?: string | null
          selado_por_nome?: string | null
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "fechamento_mes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      fechamento_mes_numeros: {
        Row: {
          ajuste: number | null
          alvo_id: string
          empresa_id: string
          equipe_id: string | null
          mes: string
          meta: number | null
          nivel: string
          nome: string | null
          pagamentos: number
          recebido: number
          recebido_ho: number
          setor_id: string | null
          versao: number
        }
        ComputedFields: never
        Insert: {
          ajuste?: number | null
          alvo_id: string
          empresa_id: string
          equipe_id?: string | null
          mes: string
          meta?: number | null
          nivel: string
          nome?: string | null
          pagamentos?: number
          recebido?: number
          recebido_ho?: number
          setor_id?: string | null
          versao: number
        }
        Update: {
          ajuste?: number | null
          alvo_id?: string
          empresa_id?: string
          equipe_id?: string | null
          mes?: string
          meta?: number | null
          nivel?: string
          nome?: string | null
          pagamentos?: number
          recebido?: number
          recebido_ho?: number
          setor_id?: string | null
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "fechamento_mes_numeros_empresa_id_mes_versao_fkey"
            columns: ["empresa_id", "mes", "versao"]
            isOneToOne: false
            referencedRelation: "fechamento_mes"
            referencedColumns: ["empresa_id", "mes", "versao"]
          },
        ]
      }
      fechamento_operadores: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          du_trabalhado: number | null
          empresa_id: string
          id: string
          mes: number
          operador_id: string
          situacao: string | null
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          du_trabalhado?: number | null
          empresa_id: string
          id?: string
          mes: number
          operador_id: string
          situacao?: string | null
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          du_trabalhado?: number | null
          empresa_id?: string
          id?: string
          mes?: number
          operador_id?: string
          situacao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fechamento_operadores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fechamento_operadores_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      feedbacks: {
        Row: {
          atualizado_em: string
          autor_id: string | null
          autor_nome: string
          criado_em: string
          data_feedback: string
          empresa_id: string
          id: string
          operador_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          autor_id?: string | null
          autor_nome: string
          criado_em?: string
          data_feedback: string
          empresa_id: string
          id?: string
          operador_id: string
          texto: string
        }
        Update: {
          atualizado_em?: string
          autor_id?: string | null
          autor_nome?: string
          criado_em?: string
          data_feedback?: string
          empresa_id?: string
          id?: string
          operador_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedbacks_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedbacks_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedbacks_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      halloween_liberacao: {
        Row: {
          id: number
          liberado_em: string
          liberado_por: string | null
          liberado_por_nome: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          liberado_em?: string
          liberado_por?: string | null
          liberado_por_nome?: string | null
        }
        Update: {
          id?: number
          liberado_em?: string
          liberado_por?: string | null
          liberado_por_nome?: string | null
        }
        Relationships: []
      }
      historico_acordos: {
        Row: {
          acordo_id: string
          campo_alterado: string
          criado_em: string
          empresa_id: string | null
          id: string
          usuario_id: string
          valor_anterior: string | null
          valor_novo: string | null
        }
        ComputedFields: never
        Insert: {
          acordo_id: string
          campo_alterado: string
          criado_em?: string
          empresa_id?: string | null
          id?: string
          usuario_id: string
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Update: {
          acordo_id?: string
          campo_alterado?: string
          criado_em?: string
          empresa_id?: string | null
          id?: string
          usuario_id?: string
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historico_acordos_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "acordos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_acordos_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "acordos_deduplicados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_acordos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      indicacoes: {
        Row: {
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          data_indicacao: string
          empresa_id: string
          equipe_id: string | null
          gestora: string | null
          id: string
          instituicao: string
          observacao: string | null
          operador_id: string
          setor_id: string | null
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          data_indicacao: string
          empresa_id: string
          equipe_id?: string | null
          gestora?: string | null
          id?: string
          instituicao: string
          observacao?: string | null
          operador_id: string
          setor_id?: string | null
          telefone?: string | null
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          data_indicacao?: string
          empresa_id?: string
          equipe_id?: string | null
          gestora?: string | null
          id?: string
          instituicao?: string
          observacao?: string | null
          operador_id?: string
          setor_id?: string | null
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "indicacoes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicacoes_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicacoes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      ip_localizacoes: {
        Row: {
          cidade: string | null
          consultado_em: string | null
          estado: string | null
          estado_codigo: string | null
          expira_em: string
          ip: unknown
          pais: string | null
          pais_codigo: string | null
          status: string
          ultima_tentativa_em: string
          ultimo_erro: string | null
        }
        ComputedFields: never
        Insert: {
          cidade?: string | null
          consultado_em?: string | null
          estado?: string | null
          estado_codigo?: string | null
          expira_em?: string
          ip: unknown
          pais?: string | null
          pais_codigo?: string | null
          status?: string
          ultima_tentativa_em?: string
          ultimo_erro?: string | null
        }
        Update: {
          cidade?: string | null
          consultado_em?: string | null
          estado?: string | null
          estado_codigo?: string | null
          expira_em?: string
          ip?: unknown
          pais?: string | null
          pais_codigo?: string | null
          status?: string
          ultima_tentativa_em?: string
          ultimo_erro?: string | null
        }
        Relationships: []
      }
      jornada_metas: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          grupo: string
          grupo_id: string
          meta: number
          metas_extras: number[]
          periodo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          grupo: string
          grupo_id: string
          meta: number
          metas_extras?: number[]
          periodo?: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          grupo?: string
          grupo_id?: string
          meta?: number
          metas_extras?: number[]
          periodo?: string
        }
        Relationships: [
          {
            foreignKeyName: "jornada_metas_atualizado_por_fkey1"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_metas_empresa_id_fkey1"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      jornada_metas_pessoa: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          grupo_id: string
          meta: number
          metas_extras: number[]
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          grupo_id: string
          meta: number
          metas_extras?: number[]
          perfil_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          grupo_id?: string
          meta?: number
          metas_extras?: number[]
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jornada_metas_pessoa_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_metas_pessoa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_metas_pessoa_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      jornada_registros: {
        Row: {
          apagado_em: string | null
          apagado_por: string | null
          criado_em: string
          criado_por: string | null
          data: string
          empresa_id: string
          equipe_id: string | null
          id: string
          nr: string
          perfil_id: string
          subgrupo_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          apagado_em?: string | null
          apagado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          data: string
          empresa_id: string
          equipe_id?: string | null
          id?: string
          nr: string
          perfil_id: string
          subgrupo_id?: string | null
          tipo: string
        }
        Update: {
          apagado_em?: string | null
          apagado_por?: string | null
          criado_em?: string
          criado_por?: string | null
          data?: string
          empresa_id?: string
          equipe_id?: string | null
          id?: string
          nr?: string
          perfil_id?: string
          subgrupo_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "jornada_registros_apagado_por_fkey"
            columns: ["apagado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_registros_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_registros_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_registros_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_registros_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_registros_subgrupo_id_fkey"
            columns: ["subgrupo_id"]
            isOneToOne: false
            referencedRelation: "equipe_subgrupos"
            referencedColumns: ["id"]
          },
        ]
      }
      jumpscare: {
        Row: {
          agendado_por: string | null
          agendado_por_nome: string | null
          atualizado_em: string
          dispara_em: string | null
          duracao_ms: number
          id: number
          imagem_path: string | null
        }
        ComputedFields: never
        Insert: {
          agendado_por?: string | null
          agendado_por_nome?: string | null
          atualizado_em?: string
          dispara_em?: string | null
          duracao_ms?: number
          id?: number
          imagem_path?: string | null
        }
        Update: {
          agendado_por?: string | null
          agendado_por_nome?: string | null
          atualizado_em?: string
          dispara_em?: string | null
          duracao_ms?: number
          id?: number
          imagem_path?: string | null
        }
        Relationships: []
      }
      lixeira_acordos: {
        Row: {
          acordo_id: string
          autorizado_por_id: string | null
          autorizado_por_nome: string | null
          dados_completos: Json | null
          empresa_id: string | null
          excluido_em: string | null
          excluido_por_id: string | null
          excluido_por_nome: string | null
          expira_em: string | null
          id: string
          instituicao: string | null
          motivo: string | null
          nome_cliente: string | null
          nr_cliente: string | null
          observacoes: string | null
          operador_id: string | null
          operador_nome: string | null
          status: string | null
          tipo: string | null
          transferido_para_id: string | null
          transferido_para_nome: string | null
          valor: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          acordo_id: string
          autorizado_por_id?: string | null
          autorizado_por_nome?: string | null
          dados_completos?: Json | null
          empresa_id?: string | null
          excluido_em?: string | null
          excluido_por_id?: string | null
          excluido_por_nome?: string | null
          expira_em?: string | null
          id?: string
          instituicao?: string | null
          motivo?: string | null
          nome_cliente?: string | null
          nr_cliente?: string | null
          observacoes?: string | null
          operador_id?: string | null
          operador_nome?: string | null
          status?: string | null
          tipo?: string | null
          transferido_para_id?: string | null
          transferido_para_nome?: string | null
          valor?: number | null
          vencimento?: string | null
        }
        Update: {
          acordo_id?: string
          autorizado_por_id?: string | null
          autorizado_por_nome?: string | null
          dados_completos?: Json | null
          empresa_id?: string | null
          excluido_em?: string | null
          excluido_por_id?: string | null
          excluido_por_nome?: string | null
          expira_em?: string | null
          id?: string
          instituicao?: string | null
          motivo?: string | null
          nome_cliente?: string | null
          nr_cliente?: string | null
          observacoes?: string | null
          operador_id?: string | null
          operador_nome?: string | null
          status?: string | null
          tipo?: string | null
          transferido_para_id?: string | null
          transferido_para_nome?: string | null
          valor?: number | null
          vencimento?: string | null
        }
        Relationships: []
      }
      lixeira_pix_automatico: {
        Row: {
          acordo_id: string
          dados_completos: NonNullable<Json>
          empresa_id: string
          excluido_em: string
          excluido_por: string | null
          excluido_por_nome: string | null
          expira_em: string
          id: string
          motivo: string
          nr_cliente: string
          operador_id: string | null
          operador_nome: string | null
          setor_id: string | null
          status: string
          transferido_para_nome: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          acordo_id: string
          dados_completos: NonNullable<Json>
          empresa_id: string
          excluido_em?: string
          excluido_por?: string | null
          excluido_por_nome?: string | null
          expira_em?: string
          id?: string
          motivo?: string
          nr_cliente: string
          operador_id?: string | null
          operador_nome?: string | null
          setor_id?: string | null
          status: string
          transferido_para_nome?: string | null
          valor: number
        }
        Update: {
          acordo_id?: string
          dados_completos?: NonNullable<Json>
          empresa_id?: string
          excluido_em?: string
          excluido_por?: string | null
          excluido_por_nome?: string | null
          expira_em?: string
          id?: string
          motivo?: string
          nr_cliente?: string
          operador_id?: string | null
          operador_nome?: string | null
          setor_id?: string | null
          status?: string
          transferido_para_nome?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "lixeira_pix_automatico_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      lixeira_vendas: {
        Row: {
          cliente: string | null
          contrato_assinado: boolean | null
          dados_completos: NonNullable<Json>
          data_venda: string | null
          empresa_id: string
          excluido_em: string
          excluido_por_id: string | null
          excluido_por_nome: string | null
          expira_em: string
          id: string
          motivo: string | null
          nr_documento: string | null
          operador_id: string | null
          operador_nome: string | null
          situacao: string | null
          valor_total: number | null
          venda_id: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          contrato_assinado?: boolean | null
          dados_completos: NonNullable<Json>
          data_venda?: string | null
          empresa_id: string
          excluido_em?: string
          excluido_por_id?: string | null
          excluido_por_nome?: string | null
          expira_em?: string
          id?: string
          motivo?: string | null
          nr_documento?: string | null
          operador_id?: string | null
          operador_nome?: string | null
          situacao?: string | null
          valor_total?: number | null
          venda_id: string
        }
        Update: {
          cliente?: string | null
          contrato_assinado?: boolean | null
          dados_completos?: NonNullable<Json>
          data_venda?: string | null
          empresa_id?: string
          excluido_em?: string
          excluido_por_id?: string | null
          excluido_por_nome?: string | null
          expira_em?: string
          id?: string
          motivo?: string | null
          nr_documento?: string | null
          operador_id?: string | null
          operador_nome?: string | null
          situacao?: string | null
          valor_total?: number | null
          venda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lixeira_vendas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lixeira_vendas_excluido_por_id_fkey"
            columns: ["excluido_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      login_busca_limite: {
        Row: {
          atualizado_em: string
          janela_inicio: string
          origem: string
          vazias: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          janela_inicio?: string
          origem: string
          vazias?: number
        }
        Update: {
          atualizado_em?: string
          janela_inicio?: string
          origem?: string
          vazias?: number
        }
        Relationships: []
      }
      logs_sistema: {
        Row: {
          acao: string
          alvo_rotulo: string | null
          alvo_tipo: string | null
          antes: Json | null
          campos: string[] | null
          categoria: string
          criado_em: string
          depois: Json | null
          descricao: string | null
          detalhes: Json | null
          dispositivo_alterado: boolean
          dispositivo_anterior_id: string | null
          dispositivo_id: string | null
          empresa_id: string | null
          id: string
          ip: string | null
          origem: string
          registro_id: string | null
          rota: string | null
          severidade: string
          tabela: string | null
          user_agent: string | null
          usuario_cargo: string | null
          usuario_email: string | null
          usuario_id: string | null
          usuario_nome: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          alvo_rotulo?: string | null
          alvo_tipo?: string | null
          antes?: Json | null
          campos?: string[] | null
          categoria?: string
          criado_em?: string
          depois?: Json | null
          descricao?: string | null
          detalhes?: Json | null
          dispositivo_alterado?: boolean
          dispositivo_anterior_id?: string | null
          dispositivo_id?: string | null
          empresa_id?: string | null
          id?: string
          ip?: string | null
          origem?: string
          registro_id?: string | null
          rota?: string | null
          severidade?: string
          tabela?: string | null
          user_agent?: string | null
          usuario_cargo?: string | null
          usuario_email?: string | null
          usuario_id?: string | null
          usuario_nome?: string | null
        }
        Update: {
          acao?: string
          alvo_rotulo?: string | null
          alvo_tipo?: string | null
          antes?: Json | null
          campos?: string[] | null
          categoria?: string
          criado_em?: string
          depois?: Json | null
          descricao?: string | null
          detalhes?: Json | null
          dispositivo_alterado?: boolean
          dispositivo_anterior_id?: string | null
          dispositivo_id?: string | null
          empresa_id?: string | null
          id?: string
          ip?: string | null
          origem?: string
          registro_id?: string | null
          rota?: string | null
          severidade?: string
          tabela?: string | null
          user_agent?: string | null
          usuario_cargo?: string | null
          usuario_email?: string | null
          usuario_id?: string | null
          usuario_nome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logs_sistema_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logs_sistema_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_lateral_ordem: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          cargo: string
          empresa_id: string
          ordem: string[]
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          cargo?: string
          empresa_id: string
          ordem?: string[]
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          cargo?: string
          empresa_id?: string
          ordem?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "menu_lateral_ordem_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_lateral_ordem_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      mestre_equipes: {
        Row: {
          atualizado_em: string
          cod_grupo_filtro: string
          criado_em: string
          destino: string
          destino_setor_id: string | null
          empresa_id: string
          equipe_id: string | null
          estado: string
          id: string
          nome_subgrupo: string
          primeira_aparicao: string
          ultima_aparicao: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cod_grupo_filtro: string
          criado_em?: string
          destino?: string
          destino_setor_id?: string | null
          empresa_id: string
          equipe_id?: string | null
          estado?: string
          id?: string
          nome_subgrupo: string
          primeira_aparicao: string
          ultima_aparicao: string
        }
        Update: {
          atualizado_em?: string
          cod_grupo_filtro?: string
          criado_em?: string
          destino?: string
          destino_setor_id?: string | null
          empresa_id?: string
          equipe_id?: string | null
          estado?: string
          id?: string
          nome_subgrupo?: string
          primeira_aparicao?: string
          ultima_aparicao?: string
        }
        Relationships: [
          {
            foreignKeyName: "mestre_equipes_destino_setor_id_fkey"
            columns: ["destino_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_equipes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_equipes_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
        ]
      }
      mestre_eventos: {
        Row: {
          cod_grupo_filtro: string | null
          criado_em: string
          detalhes: Json | null
          empresa_id: string
          id: number
          lote_id: string | null
          rotulo: string | null
          tipo: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          cod_grupo_filtro?: string | null
          criado_em?: string
          detalhes?: Json | null
          empresa_id: string
          id?: never
          lote_id?: string | null
          rotulo?: string | null
          tipo: string
          usuario_id?: string | null
        }
        Update: {
          cod_grupo_filtro?: string | null
          criado_em?: string
          detalhes?: Json | null
          empresa_id?: string
          id?: never
          lote_id?: string | null
          rotulo?: string | null
          tipo?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mestre_eventos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_eventos_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "mestre_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_eventos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      mestre_grupos: {
        Row: {
          atualizado_em: string
          cidade_id: string | null
          classificada_em: string | null
          classificada_por_id: string | null
          cod_grupo_filtro: string
          criado_em: string
          empresa_id: string
          estado: string
          id: string
          nome_grupo_filtro: string
          observacao: string | null
          primeira_aparicao: string
          regra: string | null
          setor_id: string | null
          ultima_aparicao: string
          vinculado_em: string | null
          vinculado_por_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cidade_id?: string | null
          classificada_em?: string | null
          classificada_por_id?: string | null
          cod_grupo_filtro: string
          criado_em?: string
          empresa_id: string
          estado?: string
          id?: string
          nome_grupo_filtro?: string
          observacao?: string | null
          primeira_aparicao: string
          regra?: string | null
          setor_id?: string | null
          ultima_aparicao: string
          vinculado_em?: string | null
          vinculado_por_id?: string | null
        }
        Update: {
          atualizado_em?: string
          cidade_id?: string | null
          classificada_em?: string | null
          classificada_por_id?: string | null
          cod_grupo_filtro?: string
          criado_em?: string
          empresa_id?: string
          estado?: string
          id?: string
          nome_grupo_filtro?: string
          observacao?: string | null
          primeira_aparicao?: string
          regra?: string | null
          setor_id?: string | null
          ultima_aparicao?: string
          vinculado_em?: string | null
          vinculado_por_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mestre_grupos_cidade_fkey"
            columns: ["cidade_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "rh_celulas"
            referencedColumns: ["id", "empresa_id"]
          },
          {
            foreignKeyName: "mestre_grupos_classificada_por_id_fkey"
            columns: ["classificada_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_grupos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_grupos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_grupos_vinculado_por_id_fkey"
            columns: ["vinculado_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      mestre_lotes: {
        Row: {
          arquivo_hash: string
          arquivo_nome: string
          empresa_id: string
          estado: string
          id: string
          importado_em: string
          importado_por_id: string | null
          linhas: number
          mes: string
          promovido_em: string | null
          substituido_em: string | null
          substituido_por: string | null
          total_recebido: number
        }
        ComputedFields: never
        Insert: {
          arquivo_hash: string
          arquivo_nome: string
          empresa_id: string
          estado?: string
          id?: string
          importado_em?: string
          importado_por_id?: string | null
          linhas?: number
          mes: string
          promovido_em?: string | null
          substituido_em?: string | null
          substituido_por?: string | null
          total_recebido?: number
        }
        Update: {
          arquivo_hash?: string
          arquivo_nome?: string
          empresa_id?: string
          estado?: string
          id?: string
          importado_em?: string
          importado_por_id?: string | null
          linhas?: number
          mes?: string
          promovido_em?: string | null
          substituido_em?: string | null
          substituido_por?: string | null
          total_recebido?: number
        }
        Relationships: [
          {
            foreignKeyName: "mestre_lotes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_lotes_importado_por_id_fkey"
            columns: ["importado_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_lotes_substituido_por_fkey"
            columns: ["substituido_por"]
            isOneToOne: false
            referencedRelation: "mestre_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      mestre_recebimentos: {
        Row: {
          cliente: string
          cobradora: string
          cod_cli: string
          cod_grupo: string
          cod_grupo_filtro: string
          cod_grupo_representa: string | null
          colchao: boolean
          dias: number | null
          dias_atraso: number | null
          dias_ligacao_baixa: number | null
          dt_lig: string | null
          dt_pgto: string
          empresa_erp: string
          empresa_id: string
          id: number
          linha_num: number
          lote_id: string
          mes: string
          nome_grupo_filtro: string
          nr_documento: string
          operador_id: string | null
          operador_orig: string | null
          operador_setor_id: string | null
          parcela: string
          prev_pgto: string | null
          recebido: number
          setor: string
          setor_orig: string | null
          subgrupo_equipe: string
          tipo: string
          tipo_venda: string | null
          titulo: string
          tp_doc: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string
          cobradora?: string
          cod_cli?: string
          cod_grupo?: string
          cod_grupo_filtro: string
          cod_grupo_representa?: string | null
          colchao?: boolean
          dias?: number | null
          dias_atraso?: number | null
          dias_ligacao_baixa?: number | null
          dt_lig?: string | null
          dt_pgto: string
          empresa_erp?: string
          empresa_id: string
          id?: never
          linha_num: number
          lote_id: string
          mes: string
          nome_grupo_filtro?: string
          nr_documento?: string
          operador_id?: string | null
          operador_orig?: string | null
          operador_setor_id?: string | null
          parcela?: string
          prev_pgto?: string | null
          recebido?: number
          setor?: string
          setor_orig?: string | null
          subgrupo_equipe?: string
          tipo?: string
          tipo_venda?: string | null
          titulo?: string
          tp_doc?: string
        }
        Update: {
          cliente?: string
          cobradora?: string
          cod_cli?: string
          cod_grupo?: string
          cod_grupo_filtro?: string
          cod_grupo_representa?: string | null
          colchao?: boolean
          dias?: number | null
          dias_atraso?: number | null
          dias_ligacao_baixa?: number | null
          dt_lig?: string | null
          dt_pgto?: string
          empresa_erp?: string
          empresa_id?: string
          id?: never
          linha_num?: number
          lote_id?: string
          mes?: string
          nome_grupo_filtro?: string
          nr_documento?: string
          operador_id?: string | null
          operador_orig?: string | null
          operador_setor_id?: string | null
          parcela?: string
          prev_pgto?: string | null
          recebido?: number
          setor?: string
          setor_orig?: string | null
          subgrupo_equipe?: string
          tipo?: string
          tipo_venda?: string | null
          titulo?: string
          tp_doc?: string
        }
        Relationships: [
          {
            foreignKeyName: "mestre_recebimentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_recebimentos_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "mestre_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_recebimentos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_recebimentos_operador_setor_id_fkey"
            columns: ["operador_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      mestre_recebimentos_stage: {
        Row: {
          cliente: string
          cobradora: string
          cod_cli: string
          cod_grupo: string
          cod_grupo_filtro: string
          cod_grupo_representa: string | null
          colchao: boolean
          dias: number | null
          dias_atraso: number | null
          dias_ligacao_baixa: number | null
          dt_lig: string | null
          dt_pgto: string
          empresa_erp: string
          empresa_id: string
          id: number
          linha_num: number
          lote_id: string
          mes: string
          nome_grupo_filtro: string
          nr_documento: string
          operador_id: string | null
          operador_orig: string | null
          operador_setor_id: string | null
          parcela: string
          prev_pgto: string | null
          recebido: number
          setor: string
          setor_orig: string | null
          subgrupo_equipe: string
          tipo: string
          tipo_venda: string | null
          titulo: string
          tp_doc: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string
          cobradora?: string
          cod_cli?: string
          cod_grupo?: string
          cod_grupo_filtro: string
          cod_grupo_representa?: string | null
          colchao?: boolean
          dias?: number | null
          dias_atraso?: number | null
          dias_ligacao_baixa?: number | null
          dt_lig?: string | null
          dt_pgto: string
          empresa_erp?: string
          empresa_id: string
          id?: never
          linha_num: number
          lote_id: string
          mes: string
          nome_grupo_filtro?: string
          nr_documento?: string
          operador_id?: string | null
          operador_orig?: string | null
          operador_setor_id?: string | null
          parcela?: string
          prev_pgto?: string | null
          recebido?: number
          setor?: string
          setor_orig?: string | null
          subgrupo_equipe?: string
          tipo?: string
          tipo_venda?: string | null
          titulo?: string
          tp_doc?: string
        }
        Update: {
          cliente?: string
          cobradora?: string
          cod_cli?: string
          cod_grupo?: string
          cod_grupo_filtro?: string
          cod_grupo_representa?: string | null
          colchao?: boolean
          dias?: number | null
          dias_atraso?: number | null
          dias_ligacao_baixa?: number | null
          dt_lig?: string | null
          dt_pgto?: string
          empresa_erp?: string
          empresa_id?: string
          id?: never
          linha_num?: number
          lote_id?: string
          mes?: string
          nome_grupo_filtro?: string
          nr_documento?: string
          operador_id?: string | null
          operador_orig?: string | null
          operador_setor_id?: string | null
          parcela?: string
          prev_pgto?: string | null
          recebido?: number
          setor?: string
          setor_orig?: string | null
          subgrupo_equipe?: string
          tipo?: string
          tipo_venda?: string | null
          titulo?: string
          tp_doc?: string
        }
        Relationships: []
      }
      metas: {
        Row: {
          ano: number
          created_at: string | null
          criado_por: string | null
          empresa_id: string
          id: string
          mes: number
          meta_acordos: number
          meta_indireta_ativa: boolean
          meta_indireta_valor: number
          meta_proporcional: boolean
          meta_valor: number
          metas_extras: NonNullable<Json>
          referencia_id: string
          regua: string | null
          tipo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ano: number
          created_at?: string | null
          criado_por?: string | null
          empresa_id: string
          id?: string
          mes: number
          meta_acordos?: number
          meta_indireta_ativa?: boolean
          meta_indireta_valor?: number
          meta_proporcional?: boolean
          meta_valor?: number
          metas_extras?: NonNullable<Json>
          referencia_id: string
          regua?: string | null
          tipo: string
          updated_at?: string | null
        }
        Update: {
          ano?: number
          created_at?: string | null
          criado_por?: string | null
          empresa_id?: string
          id?: string
          mes?: number
          meta_acordos?: number
          meta_indireta_ativa?: boolean
          meta_indireta_valor?: number
          meta_proporcional?: boolean
          meta_valor?: number
          metas_extras?: NonNullable<Json>
          referencia_id?: string
          regua?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "metas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_config_mes: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          contar_dia_atual: boolean
          criado_em: string
          empresa_id: string
          feriados: NonNullable<Json>
          id: string
          mes: number
          quartis: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          contar_dia_atual?: boolean
          criado_em?: string
          empresa_id: string
          feriados?: NonNullable<Json>
          id?: string
          mes: number
          quartis?: NonNullable<Json>
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          contar_dia_atual?: boolean
          criado_em?: string
          empresa_id?: string
          feriados?: NonNullable<Json>
          id?: string
          mes?: number
          quartis?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "metas_config_mes_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_config_mes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_config_setor_mes: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          contar_dia_atual: boolean
          criado_em: string
          empresa_id: string
          feriados: NonNullable<Json>
          id: string
          mes: number
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          contar_dia_atual?: boolean
          criado_em?: string
          empresa_id: string
          feriados?: NonNullable<Json>
          id?: string
          mes: number
          setor_id: string
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          contar_dia_atual?: boolean
          criado_em?: string
          empresa_id?: string
          feriados?: NonNullable<Json>
          id?: string
          mes?: number
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "metas_config_setor_mes_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_config_setor_mes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_config_setor_mes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_dias_uteis_pessoa: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          criado_em: string
          dias: NonNullable<Json>
          empresa_id: string
          id: string
          mes: number
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          dias?: NonNullable<Json>
          empresa_id: string
          id?: string
          mes: number
          perfil_id: string
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          criado_em?: string
          dias?: NonNullable<Json>
          empresa_id?: string
          id?: string
          mes?: number
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "metas_dias_uteis_pessoa_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_dias_uteis_pessoa_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_dias_uteis_pessoa_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_validacoes: {
        Row: {
          ano: number
          empresa_id: string
          id: string
          mes: number
          motivo_reabertura: string | null
          reaberto_em: string | null
          reaberto_por: string | null
          setor_id: string
          status: string
          validado_em: string | null
          validado_por: string | null
        }
        ComputedFields: never
        Insert: {
          ano: number
          empresa_id: string
          id?: string
          mes: number
          motivo_reabertura?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          setor_id: string
          status?: string
          validado_em?: string | null
          validado_por?: string | null
        }
        Update: {
          ano?: number
          empresa_id?: string
          id?: string
          mes?: number
          motivo_reabertura?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          setor_id?: string
          status?: string
          validado_em?: string | null
          validado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "metas_validacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_validacoes_reaberto_por_fkey"
            columns: ["reaberto_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_validacoes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metas_validacoes_validado_por_fkey"
            columns: ["validado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      modelos_mensagem: {
        Row: {
          ativo: boolean
          conteudo: string
          criado_em: string
          empresa_id: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conteudo: string
          criado_em?: string
          empresa_id: string
          id?: string
          nome: string
        }
        Update: {
          ativo?: boolean
          conteudo?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "modelos_mensagem_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      modo_leve_zerado: {
        Row: {
          id: number
          zerado_em: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          zerado_em?: string | null
        }
        Update: {
          id?: number
          zerado_em?: string | null
        }
        Relationships: []
      }
      mural_outubro: {
        Row: {
          abre_em: string | null
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          id: number
          liberado: boolean
        }
        ComputedFields: never
        Insert: {
          abre_em?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          id?: number
          liberado?: boolean
        }
        Update: {
          abre_em?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          id?: number
          liberado?: boolean
        }
        Relationships: []
      }
      mural_outubro_lendas: {
        Row: {
          clicou_em: string | null
          ganhou_em: string | null
          nome: string
          perfil_id: string
          posicao: number
        }
        ComputedFields: never
        Insert: {
          clicou_em?: string | null
          ganhou_em?: string | null
          nome: string
          perfil_id: string
          posicao: number
        }
        Update: {
          clicou_em?: string | null
          ganhou_em?: string | null
          nome?: string
          perfil_id?: string
          posicao?: number
        }
        Relationships: []
      }
      natal_abertura: {
        Row: {
          adiou_vezes: number
          assistiu_em: string | null
          atualizado_em: string
          liberou_em: string | null
          pulou_em: string | null
          usuario_id: string
          video: string | null
        }
        ComputedFields: never
        Insert: {
          adiou_vezes?: number
          assistiu_em?: string | null
          atualizado_em?: string
          liberou_em?: string | null
          pulou_em?: string | null
          usuario_id: string
          video?: string | null
        }
        Update: {
          adiou_vezes?: number
          assistiu_em?: string | null
          atualizado_em?: string
          liberou_em?: string | null
          pulou_em?: string | null
          usuario_id?: string
          video?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "natal_abertura_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_liberacao: {
        Row: {
          id: number
          liberado_em: string
          liberado_por: string | null
          liberado_por_nome: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          liberado_em?: string
          liberado_por?: string | null
          liberado_por_nome?: string | null
        }
        Update: {
          id?: number
          liberado_em?: string
          liberado_por?: string | null
          liberado_por_nome?: string | null
        }
        Relationships: []
      }
      natal_livro_curtidas: {
        Row: {
          cabine: number
          chave: number
          curtida_em: string
          perfil_id: string
          semente: number
        }
        ComputedFields: never
        Insert: {
          cabine: number
          chave: number
          curtida_em?: string
          perfil_id: string
          semente: number
        }
        Update: {
          cabine?: number
          chave?: number
          curtida_em?: string
          perfil_id?: string
          semente?: number
        }
        Relationships: [
          {
            foreignKeyName: "natal_livro_curtidas_chave_cabine_semente_fkey"
            columns: ["chave", "cabine", "semente"]
            isOneToOne: false
            referencedRelation: "natal_livro_fotos"
            referencedColumns: ["chave", "cabine", "semente"]
          },
          {
            foreignKeyName: "natal_livro_curtidas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_livro_fotos: {
        Row: {
          cabine: number
          chave: number
          enviou_a: string | null
          enviou_b: string | null
          perfil_a: string
          perfil_b: string
          publicada_em: string | null
          semente: number
          tirada_em: string
        }
        ComputedFields: never
        Insert: {
          cabine: number
          chave: number
          enviou_a?: string | null
          enviou_b?: string | null
          perfil_a: string
          perfil_b: string
          publicada_em?: never
          semente: number
          tirada_em: string
        }
        Update: {
          cabine?: number
          chave?: number
          enviou_a?: string | null
          enviou_b?: string | null
          perfil_a?: string
          perfil_b?: string
          publicada_em?: never
          semente?: number
          tirada_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "natal_livro_fotos_perfil_a_fkey"
            columns: ["perfil_a"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "natal_livro_fotos_perfil_b_fkey"
            columns: ["perfil_b"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_quebra_nozes: {
        Row: {
          ajustes: NonNullable<Json>
          atualizado_em: string
          atualizado_por_nome: string | null
          automaticas: boolean
          boletim: boolean
          chamada_10h: boolean
          chamada_cidade: string | null
          chamada_em: string | null
          chamada_numero: number
          chamada_tipo: string | null
          id: number
          sons: boolean
        }
        ComputedFields: never
        Insert: {
          ajustes?: NonNullable<Json>
          atualizado_em?: string
          atualizado_por_nome?: string | null
          automaticas?: boolean
          boletim?: boolean
          chamada_10h?: boolean
          chamada_cidade?: string | null
          chamada_em?: string | null
          chamada_numero?: number
          chamada_tipo?: string | null
          id?: number
          sons?: boolean
        }
        Update: {
          ajustes?: NonNullable<Json>
          atualizado_em?: string
          atualizado_por_nome?: string | null
          automaticas?: boolean
          boletim?: boolean
          chamada_10h?: boolean
          chamada_cidade?: string | null
          chamada_em?: string | null
          chamada_numero?: number
          chamada_tipo?: string | null
          id?: number
          sons?: boolean
        }
        Relationships: []
      }
      natal_quebra_nozes_destaques: {
        Row: {
          calculado_dia: string
          calculado_em: string
          cidade: string
          dados: NonNullable<Json>
          dia: string | null
        }
        ComputedFields: never
        Insert: {
          calculado_dia: string
          calculado_em?: string
          cidade: string
          dados?: NonNullable<Json>
          dia?: string | null
        }
        Update: {
          calculado_dia?: string
          calculado_em?: string
          cidade?: string
          dados?: NonNullable<Json>
          dia?: string | null
        }
        Relationships: []
      }
      natal_quebra_nozes_lider: {
        Row: {
          calculado_em: string
          cidade: string
          dados: Json | null
          dia: string
          sessao: string
        }
        ComputedFields: never
        Insert: {
          calculado_em?: string
          cidade: string
          dados?: Json | null
          dia: string
          sessao: string
        }
        Update: {
          calculado_em?: string
          cidade?: string
          dados?: Json | null
          dia?: string
          sessao?: string
        }
        Relationships: []
      }
      natal_quebra_nozes_parabens_freio: {
        Row: {
          cidade: string
          ultimo: string
        }
        ComputedFields: never
        Insert: {
          cidade: string
          ultimo?: string
        }
        Update: {
          cidade?: string
          ultimo?: string
        }
        Relationships: []
      }
      natal_roda_cabines: {
        Row: {
          cabine: number
          chave: number
          ordem: number
          perfil_id: string
          setor_id: string | null
        }
        ComputedFields: never
        Insert: {
          cabine: number
          chave: number
          ordem: number
          perfil_id: string
          setor_id?: string | null
        }
        Update: {
          cabine?: number
          chave?: number
          ordem?: number
          perfil_id?: string
          setor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "natal_roda_cabines_chave_fkey"
            columns: ["chave"]
            isOneToOne: false
            referencedRelation: "natal_roda_voltas"
            referencedColumns: ["chave"]
          },
          {
            foreignKeyName: "natal_roda_cabines_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_roda_fotos_duplas: {
        Row: {
          cabine: number
          chave: number
          numero: number | null
          perfil_a: string
          perfil_b: string
          semente: number
          tirada_em: string
        }
        ComputedFields: never
        Insert: {
          cabine: number
          chave: number
          numero?: number | null
          perfil_a: string
          perfil_b: string
          semente: number
          tirada_em?: string
        }
        Update: {
          cabine?: number
          chave?: number
          numero?: number | null
          perfil_a?: string
          perfil_b?: string
          semente?: number
          tirada_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "natal_roda_fotos_duplas_perfil_a_fkey"
            columns: ["perfil_a"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "natal_roda_fotos_duplas_perfil_b_fkey"
            columns: ["perfil_b"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_roda_inscricoes: {
        Row: {
          inscrito_em: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          inscrito_em?: string
          perfil_id: string
        }
        Update: {
          inscrito_em?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "natal_roda_inscricoes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_roda_voltas: {
        Row: {
          chave: number
          dia: string
          sorteado_em: string
        }
        ComputedFields: never
        Insert: {
          chave: number
          dia: string
          sorteado_em?: string
        }
        Update: {
          chave?: number
          dia?: string
          sorteado_em?: string
        }
        Relationships: []
      }
      natal_trem_config: {
        Row: {
          abre: string
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          fecha: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          abre?: string
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          fecha?: string
          id?: boolean
        }
        Update: {
          abre?: string
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          fecha?: string
          id?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "natal_trem_config_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_trem_inicio: {
        Row: {
          id: boolean
          inicio: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          inicio: string
        }
        Update: {
          id?: boolean
          inicio?: string
        }
        Relationships: []
      }
      natal_trem_inscricoes: {
        Row: {
          inscrito_em: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          inscrito_em?: string
          perfil_id: string
        }
        Update: {
          inscrito_em?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "natal_trem_inscricoes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      natal_trem_viagens: {
        Row: {
          chave: number
          dia: string
          passageiros: string[]
          sorteado_em: string
        }
        ComputedFields: never
        Insert: {
          chave: number
          dia: string
          passageiros: string[]
          sorteado_em?: string
        }
        Update: {
          chave?: number
          dia?: string
          passageiros?: string[]
          sorteado_em?: string
        }
        Relationships: []
      }
      notificacoes: {
        Row: {
          acordo_id: string | null
          autor_foto: string | null
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          empresa_id: string | null
          id: string
          lida: boolean
          mensagem: string
          rota: string | null
          titulo: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acordo_id?: string | null
          autor_foto?: string | null
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          empresa_id?: string | null
          id?: string
          lida?: boolean
          mensagem: string
          rota?: string | null
          titulo: string
          usuario_id?: string | null
        }
        Update: {
          acordo_id?: string | null
          autor_foto?: string | null
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          empresa_id?: string | null
          id?: string
          lida?: boolean
          mensagem?: string
          rota?: string | null
          titulo?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "acordos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "acordos_deduplicados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      nr_registros: {
        Row: {
          acordo_id: string
          atualizado_em: string
          campo: string
          criado_em: string
          empresa_id: string
          id: string
          nr_value: string
          operador_id: string
          operador_nome: string | null
        }
        ComputedFields: never
        Insert: {
          acordo_id: string
          atualizado_em?: string
          campo?: string
          criado_em?: string
          empresa_id: string
          id?: string
          nr_value: string
          operador_id: string
          operador_nome?: string | null
        }
        Update: {
          acordo_id?: string
          atualizado_em?: string
          campo?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          nr_value?: string
          operador_id?: string
          operador_nome?: string | null
        }
        Relationships: []
      }
      numeros_celulares: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          id: string
          identificacao: string
          modelo: string | null
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id: string
          id?: string
          identificacao: string
          modelo?: string | null
          setor_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id?: string
          id?: string
          identificacao?: string
          modelo?: string | null
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "numeros_celulares_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "numeros_celulares_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      numeros_config: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          criado_em: string
          empresa_id: string
          setor_nucleo_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          criado_em?: string
          empresa_id: string
          setor_nucleo_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          criado_em?: string
          empresa_id?: string
          setor_nucleo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "numeros_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: true
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "numeros_config_setor_nucleo_id_fkey"
            columns: ["setor_nucleo_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      numeros_lixeira: {
        Row: {
          celular_id: string
          celular_identificacao: string
          empresa_id: string
          excluido_em: string
          excluido_por: string | null
          excluido_por_nome: string | null
          id: string
          lote_id: string
          movimentacoes: NonNullable<Json>
          numero: string | null
          operador_nome: string | null
          posse: string | null
          quantidade_numeros: number
          registro: NonNullable<Json>
          registro_id: string
          setor_id: string | null
          setor_nome: string | null
          situacao: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          celular_id: string
          celular_identificacao: string
          empresa_id: string
          excluido_em?: string
          excluido_por?: string | null
          excluido_por_nome?: string | null
          id?: string
          lote_id: string
          movimentacoes?: NonNullable<Json>
          numero?: string | null
          operador_nome?: string | null
          posse?: string | null
          quantidade_numeros?: number
          registro: NonNullable<Json>
          registro_id: string
          setor_id?: string | null
          setor_nome?: string | null
          situacao?: string | null
          tipo: string
        }
        Update: {
          celular_id?: string
          celular_identificacao?: string
          empresa_id?: string
          excluido_em?: string
          excluido_por?: string | null
          excluido_por_nome?: string | null
          id?: string
          lote_id?: string
          movimentacoes?: NonNullable<Json>
          numero?: string | null
          operador_nome?: string | null
          posse?: string | null
          quantidade_numeros?: number
          registro?: NonNullable<Json>
          registro_id?: string
          setor_id?: string | null
          setor_nome?: string | null
          situacao?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "numeros_lixeira_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      numeros_movimentacoes: {
        Row: {
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          descricao: string
          empresa_id: string
          id: string
          motivo: string | null
          numero_id: string
          observacao: string | null
          operador_destino_id: string | null
          operador_destino_nome: string | null
          operador_origem_id: string | null
          operador_origem_nome: string | null
          setor_destino_id: string | null
          setor_destino_nome: string | null
          setor_origem_id: string | null
          setor_origem_nome: string | null
          situacao_anterior: string | null
          situacao_nova: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          descricao: string
          empresa_id: string
          id?: string
          motivo?: string | null
          numero_id: string
          observacao?: string | null
          operador_destino_id?: string | null
          operador_destino_nome?: string | null
          operador_origem_id?: string | null
          operador_origem_nome?: string | null
          setor_destino_id?: string | null
          setor_destino_nome?: string | null
          setor_origem_id?: string | null
          setor_origem_nome?: string | null
          situacao_anterior?: string | null
          situacao_nova?: string | null
          tipo: string
        }
        Update: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          descricao?: string
          empresa_id?: string
          id?: string
          motivo?: string | null
          numero_id?: string
          observacao?: string | null
          operador_destino_id?: string | null
          operador_destino_nome?: string | null
          operador_origem_id?: string | null
          operador_origem_nome?: string | null
          setor_destino_id?: string | null
          setor_destino_nome?: string | null
          setor_origem_id?: string | null
          setor_origem_nome?: string | null
          situacao_anterior?: string | null
          situacao_nova?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "numeros_movimentacoes_numero_id_fkey"
            columns: ["numero_id"]
            isOneToOne: false
            referencedRelation: "numeros_whatsapp"
            referencedColumns: ["id"]
          },
        ]
      }
      numeros_whatsapp: {
        Row: {
          atualizado_em: string
          celular_id: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          etiquetas: string[]
          id: string
          motivo_retorno: string | null
          numero: string
          observacao_retorno: string | null
          operador_id: string | null
          posse: string
          prazo_ate: string | null
          prazo_notificado_em: string | null
          setor_id: string
          situacao: string
          situacao_desde: string | null
          situacao_por: string | null
          tratamento: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          celular_id: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id: string
          etiquetas?: string[]
          id?: string
          motivo_retorno?: string | null
          numero: string
          observacao_retorno?: string | null
          operador_id?: string | null
          posse?: string
          prazo_ate?: string | null
          prazo_notificado_em?: string | null
          setor_id: string
          situacao?: string
          situacao_desde?: string | null
          situacao_por?: string | null
          tratamento?: string | null
        }
        Update: {
          atualizado_em?: string
          celular_id?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id?: string
          etiquetas?: string[]
          id?: string
          motivo_retorno?: string | null
          numero?: string
          observacao_retorno?: string | null
          operador_id?: string | null
          posse?: string
          prazo_ate?: string | null
          prazo_notificado_em?: string | null
          setor_id?: string
          situacao?: string
          situacao_desde?: string | null
          situacao_por?: string | null
          tratamento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "numeros_whatsapp_celular_id_fkey"
            columns: ["celular_id"]
            isOneToOne: false
            referencedRelation: "numeros_celulares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "numeros_whatsapp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "numeros_whatsapp_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "numeros_whatsapp_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      ouvidoria_acessos: {
        Row: {
          concedido_por: string | null
          concedido_por_nome: string | null
          criado_em: string
          empresa_id: string
          id: string
          nivel: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          concedido_por?: string | null
          concedido_por_nome?: string | null
          criado_em?: string
          empresa_id: string
          id?: string
          nivel?: string
          usuario_id: string
        }
        Update: {
          concedido_por?: string | null
          concedido_por_nome?: string | null
          criado_em?: string
          empresa_id?: string
          id?: string
          nivel?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ouvidoria_acessos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_acessos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      ouvidoria_andamentos: {
        Row: {
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          empresa_id: string
          id: string
          manifestacao_id: string
          ordem: number
          status_de: string | null
          status_para: string | null
          texto: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          empresa_id: string
          id?: string
          manifestacao_id: string
          ordem?: never
          status_de?: string | null
          status_para?: string | null
          texto?: string | null
          tipo: string
        }
        Update: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          empresa_id?: string
          id?: string
          manifestacao_id?: string
          ordem?: never
          status_de?: string | null
          status_para?: string | null
          texto?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "ouvidoria_andamentos_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_andamentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_andamentos_manifestacao_id_fkey"
            columns: ["manifestacao_id"]
            isOneToOne: false
            referencedRelation: "ouvidoria_manifestacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      ouvidoria_anexos: {
        Row: {
          caminho: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          id: string
          manifestacao_id: string
          nome: string
          setor_id: string
          tamanho: number | null
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          caminho: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id: string
          id?: string
          manifestacao_id: string
          nome: string
          setor_id: string
          tamanho?: number | null
          tipo?: string | null
        }
        Update: {
          caminho?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id?: string
          id?: string
          manifestacao_id?: string
          nome?: string
          setor_id?: string
          tamanho?: number | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ouvidoria_anexos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_anexos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_anexos_manifestacao_id_fkey"
            columns: ["manifestacao_id"]
            isOneToOne: false
            referencedRelation: "ouvidoria_manifestacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_anexos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      ouvidoria_etiquetas: {
        Row: {
          cor: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          nome: string
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          cor: string
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          id?: string
          nome: string
          setor_id: string
        }
        Update: {
          cor?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ouvidoria_etiquetas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_etiquetas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_etiquetas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      ouvidoria_grupos: {
        Row: {
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string | null
          codigo: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          descricao: string
          empresa_id: string
          encerrado_em: string | null
          id: string
          numero: number
          providencia: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          setor_id: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          assunto: string
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          canal?: string | null
          codigo: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          descricao: string
          empresa_id: string
          encerrado_em?: string | null
          id?: string
          numero?: number
          providencia?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          setor_id: string
          titulo: string
        }
        Update: {
          assunto?: string
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          canal?: string | null
          codigo?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          descricao?: string
          empresa_id?: string
          encerrado_em?: string | null
          id?: string
          numero?: number
          providencia?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          setor_id?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "ouvidoria_grupos_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_grupos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_grupos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_grupos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_grupos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      ouvidoria_manifestacoes: {
        Row: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        ComputedFields: never
        Insert: {
          acompanhar?: boolean
          anuidades?: number[]
          anuidades_etiquetas?: NonNullable<Json>
          assunto: string
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          canal: string
          codigo: string
          codigo_cliente?: string | null
          conselho_uf?: string | null
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          data_manifestacao: string
          data_resposta?: string | null
          descricao: string
          empresa_id: string
          excluido_em?: string | null
          excluido_por?: string | null
          excluido_por_nome?: string | null
          grupo_id?: string | null
          id?: string
          nome_profissional: string
          numero?: number
          observacoes?: string | null
          providencia?: string | null
          responsavel_ciente_em?: string | null
          responsavel_encaminhado_em?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          responsavel_respondeu_em?: string | null
          responsavel_resposta_vista_em?: string | null
          retorno_agendado_em?: string | null
          retorno_agendado_nota?: string | null
          retorno_agendado_por?: string | null
          retorno_agendado_por_nome?: string | null
          setor_id: string
          situacao_financeira?: string | null
          status?: string
          ticket_aberto_em?: string | null
          ticket_aberto_por_nome?: string | null
          ticket_numero?: string | null
          ticket_pedido?: string | null
          ticket_status?: string | null
        }
        Update: {
          acompanhar?: boolean
          anuidades?: number[]
          anuidades_etiquetas?: NonNullable<Json>
          assunto?: string
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          canal?: string
          codigo?: string
          codigo_cliente?: string | null
          conselho_uf?: string | null
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          data_manifestacao?: string
          data_resposta?: string | null
          descricao?: string
          empresa_id?: string
          excluido_em?: string | null
          excluido_por?: string | null
          excluido_por_nome?: string | null
          grupo_id?: string | null
          id?: string
          nome_profissional?: string
          numero?: number
          observacoes?: string | null
          providencia?: string | null
          responsavel_ciente_em?: string | null
          responsavel_encaminhado_em?: string | null
          responsavel_id?: string | null
          responsavel_nome?: string | null
          responsavel_respondeu_em?: string | null
          responsavel_resposta_vista_em?: string | null
          retorno_agendado_em?: string | null
          retorno_agendado_nota?: string | null
          retorno_agendado_por?: string | null
          retorno_agendado_por_nome?: string | null
          setor_id?: string
          situacao_financeira?: string | null
          status?: string
          ticket_aberto_em?: string | null
          ticket_aberto_por_nome?: string | null
          ticket_numero?: string | null
          ticket_pedido?: string | null
          ticket_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ouvidoria_manifestacoes_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_manifestacoes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_manifestacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_manifestacoes_excluido_por_fkey"
            columns: ["excluido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_manifestacoes_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "ouvidoria_grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_manifestacoes_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_manifestacoes_retorno_agendado_por_fkey"
            columns: ["retorno_agendado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ouvidoria_manifestacoes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      ouvidoria_retorno_avisos: {
        Row: {
          agendado_em: string
          avisado_em: string
          manifestacao_id: string
        }
        ComputedFields: never
        Insert: {
          agendado_em: string
          avisado_em?: string
          manifestacao_id: string
        }
        Update: {
          agendado_em?: string
          avisado_em?: string
          manifestacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ouvidoria_retorno_avisos_manifestacao_id_fkey"
            columns: ["manifestacao_id"]
            isOneToOne: false
            referencedRelation: "ouvidoria_manifestacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          acesso_multiempresa: boolean
          acesso_multiempresa_em: string | null
          acesso_multiempresa_por_id: string | null
          arquivado: boolean
          ativo: boolean
          atualizado_em: string
          chat_bloqueado: boolean
          chat_boas_vindas_em: string | null
          criado_em: string
          desligado_em: string | null
          email: string
          empresa_id: string
          equipe_id: string | null
          ferias_ate: string | null
          ferias_desde: string | null
          foto_url: string | null
          halloween_boas_vindas_em: string | null
          halloween_desligado: boolean
          ia_tipo_id: string | null
          id: string
          lider_id: string | null
          menor_aprendiz: boolean
          nome: string
          perfil: string
          pet_despedida: string | null
          robo: boolean
          senha_alterada: boolean
          senha_inicial_expirada_em: string | null
          senha_inicial_pendente: boolean
          senha_inicial_trocada_em: string | null
          senha_troca_obrigatoria: boolean
          setor_id: string | null
          situacao: string
          subgrupo_id: string | null
          tampermonkey_configured: boolean | null
          tour_visto_em: string | null
          usuario: string | null
          viu_notificacao_chatplay: boolean | null
          fn_senha_pode_ser_pedido: boolean | null
          fn_transferencia_pode_ser_pedido: boolean | null
        }
        ComputedFields:
          | "fn_senha_pode_ser_pedido"
          | "fn_transferencia_pode_ser_pedido"
        Insert: {
          acesso_multiempresa?: boolean
          acesso_multiempresa_em?: string | null
          acesso_multiempresa_por_id?: string | null
          arquivado?: boolean
          ativo?: boolean
          atualizado_em?: string
          chat_bloqueado?: boolean
          chat_boas_vindas_em?: string | null
          criado_em?: string
          desligado_em?: string | null
          email: string
          empresa_id: string
          equipe_id?: string | null
          ferias_ate?: string | null
          ferias_desde?: string | null
          foto_url?: string | null
          halloween_boas_vindas_em?: string | null
          halloween_desligado?: boolean
          ia_tipo_id?: string | null
          id: string
          lider_id?: string | null
          menor_aprendiz?: boolean
          nome: string
          perfil: string
          pet_despedida?: string | null
          robo?: boolean
          senha_alterada?: boolean
          senha_inicial_expirada_em?: string | null
          senha_inicial_pendente?: boolean
          senha_inicial_trocada_em?: string | null
          senha_troca_obrigatoria?: boolean
          setor_id?: string | null
          situacao?: string
          subgrupo_id?: string | null
          tampermonkey_configured?: boolean | null
          tour_visto_em?: string | null
          usuario?: string | null
          viu_notificacao_chatplay?: boolean | null
        }
        Update: {
          acesso_multiempresa?: boolean
          acesso_multiempresa_em?: string | null
          acesso_multiempresa_por_id?: string | null
          arquivado?: boolean
          ativo?: boolean
          atualizado_em?: string
          chat_bloqueado?: boolean
          chat_boas_vindas_em?: string | null
          criado_em?: string
          desligado_em?: string | null
          email?: string
          empresa_id?: string
          equipe_id?: string | null
          ferias_ate?: string | null
          ferias_desde?: string | null
          foto_url?: string | null
          halloween_boas_vindas_em?: string | null
          halloween_desligado?: boolean
          ia_tipo_id?: string | null
          id?: string
          lider_id?: string | null
          menor_aprendiz?: boolean
          nome?: string
          perfil?: string
          pet_despedida?: string | null
          robo?: boolean
          senha_alterada?: boolean
          senha_inicial_expirada_em?: string | null
          senha_inicial_pendente?: boolean
          senha_inicial_trocada_em?: string | null
          senha_troca_obrigatoria?: boolean
          setor_id?: string | null
          situacao?: string
          subgrupo_id?: string | null
          tampermonkey_configured?: boolean | null
          tour_visto_em?: string | null
          usuario?: string | null
          viu_notificacao_chatplay?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "perfis_acesso_multiempresa_por_id_fkey"
            columns: ["acesso_multiempresa_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_ia_tipo_id_fkey"
            columns: ["ia_tipo_id"]
            isOneToOne: false
            referencedRelation: "vendas_ia_tipos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_lider_id_fkey"
            columns: ["lider_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_perfil_fkey"
            columns: ["perfil"]
            isOneToOne: false
            referencedRelation: "cargos"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "perfis_setor_da_empresa_fkey"
            columns: ["setor_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id", "empresa_id"]
          },
          {
            foreignKeyName: "perfis_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_subgrupo_id_fkey"
            columns: ["subgrupo_id"]
            isOneToOne: false
            referencedRelation: "equipe_subgrupos"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis_empresas_acesso: {
        Row: {
          concedido_em: string
          concedido_por: string | null
          empresa_id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          concedido_em?: string
          concedido_por?: string | null
          empresa_id: string
          perfil_id: string
        }
        Update: {
          concedido_em?: string
          concedido_por?: string | null
          empresa_id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfis_empresas_acesso_concedido_por_fkey"
            columns: ["concedido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_empresas_acesso_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_empresas_acesso_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis_permissoes: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          id: string
          permissoes: NonNullable<Json>
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          id?: string
          permissoes?: NonNullable<Json>
          usuario_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          id?: string
          permissoes?: NonNullable<Json>
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfis_permissoes_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_permissoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_permissoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis_transferencias: {
        Row: {
          acordos_apagados: number
          clones_removidos: NonNullable<Json>
          criado_em: string
          criado_por: string | null
          desfeita_em: string | null
          desfeita_por: string | null
          destino_empresa_id: string
          destino_setor_id: string | null
          empresa_id: string
          fantasma_ativo: boolean
          fantasma_removido_em: string | null
          fantasma_removido_por: string | null
          id: string
          levou_acordos: boolean
          mes: string
          origem_equipe_id: string | null
          origem_setor_id: string | null
          perfil_id: string
          perfil_nome: string | null
          relatorio_arquivo: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          acordos_apagados?: number
          clones_removidos?: NonNullable<Json>
          criado_em?: string
          criado_por?: string | null
          desfeita_em?: string | null
          desfeita_por?: string | null
          destino_empresa_id: string
          destino_setor_id?: string | null
          empresa_id: string
          fantasma_ativo?: boolean
          fantasma_removido_em?: string | null
          fantasma_removido_por?: string | null
          id?: string
          levou_acordos: boolean
          mes: string
          origem_equipe_id?: string | null
          origem_setor_id?: string | null
          perfil_id: string
          perfil_nome?: string | null
          relatorio_arquivo?: string | null
          tipo: string
        }
        Update: {
          acordos_apagados?: number
          clones_removidos?: NonNullable<Json>
          criado_em?: string
          criado_por?: string | null
          desfeita_em?: string | null
          desfeita_por?: string | null
          destino_empresa_id?: string
          destino_setor_id?: string | null
          empresa_id?: string
          fantasma_ativo?: boolean
          fantasma_removido_em?: string | null
          fantasma_removido_por?: string | null
          id?: string
          levou_acordos?: boolean
          mes?: string
          origem_equipe_id?: string | null
          origem_setor_id?: string | null
          perfil_id?: string
          perfil_nome?: string | null
          relatorio_arquivo?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfis_transferencias_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_transferencias_desfeita_por_fkey"
            columns: ["desfeita_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_transferencias_destino_empresa_id_fkey"
            columns: ["destino_empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_transferencias_destino_setor_id_fkey"
            columns: ["destino_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_transferencias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_transferencias_fantasma_removido_por_fkey"
            columns: ["fantasma_removido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_transferencias_origem_setor_id_fkey"
            columns: ["origem_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfis_transferencias_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pesquisa_experiencia_config: {
        Row: {
          desligada_em: string | null
          desligada_por_nome: string | null
          id: number
          ligada: boolean
          ligada_em: string | null
          ligada_por: string | null
          ligada_por_nome: string | null
        }
        ComputedFields: never
        Insert: {
          desligada_em?: string | null
          desligada_por_nome?: string | null
          id?: number
          ligada?: boolean
          ligada_em?: string | null
          ligada_por?: string | null
          ligada_por_nome?: string | null
        }
        Update: {
          desligada_em?: string | null
          desligada_por_nome?: string | null
          id?: number
          ligada?: boolean
          ligada_em?: string | null
          ligada_por?: string | null
          ligada_por_nome?: string | null
        }
        Relationships: []
      }
      pesquisa_experiencia_respostas: {
        Row: {
          cargo: string | null
          comentada_em: string | null
          comentario: string | null
          empresa_id: string | null
          empresa_nome: string | null
          nome: string | null
          nota: string
          nota_em: string
          respondida_em: string
          setor_id: string | null
          setor_nome: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          comentada_em?: string | null
          comentario?: string | null
          empresa_id?: string | null
          empresa_nome?: string | null
          nome?: string | null
          nota: string
          nota_em?: string
          respondida_em?: string
          setor_id?: string | null
          setor_nome?: string | null
          usuario_id: string
        }
        Update: {
          cargo?: string | null
          comentada_em?: string | null
          comentario?: string | null
          empresa_id?: string | null
          empresa_nome?: string | null
          nome?: string | null
          nota?: string
          nota_em?: string
          respondida_em?: string
          setor_id?: string | null
          setor_nome?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pesquisa_experiencia_respostas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_economia_regras: {
        Row: {
          ativo: boolean
          atualizado_em: string
          base_recebimento: string
          cargo: string
          janela_dias: number
          moedas_por_real: number
          observacao: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          base_recebimento?: string
          cargo: string
          janela_dias?: number
          moedas_por_real?: number
          observacao?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          base_recebimento?: string
          cargo?: string
          janela_dias?: number
          moedas_por_real?: number
          observacao?: string | null
        }
        Relationships: []
      }
      pet_estado: {
        Row: {
          atualizado_em: string
          criado_em: string
          dormindo: boolean
          itens_desbloqueados: NonNullable<Json>
          moedas: number
          moedas_ganhas_total: number
          moedas_gastas_total: number
          nivel: number
          roupa_equipada: string
          streak: number
          ultimo_dia_ativo: string | null
          usuario_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dormindo?: boolean
          itens_desbloqueados?: NonNullable<Json>
          moedas?: number
          moedas_ganhas_total?: number
          moedas_gastas_total?: number
          nivel?: number
          roupa_equipada?: string
          streak?: number
          ultimo_dia_ativo?: string | null
          usuario_id: string
          xp?: number
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dormindo?: boolean
          itens_desbloqueados?: NonNullable<Json>
          moedas?: number
          moedas_ganhas_total?: number
          moedas_gastas_total?: number
          nivel?: number
          roupa_equipada?: string
          streak?: number
          ultimo_dia_ativo?: string | null
          usuario_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "pet_estado_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_inventario: {
        Row: {
          adquirido_em: string
          item_id: string
          origem: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          adquirido_em?: string
          item_id: string
          origem?: string
          usuario_id: string
        }
        Update: {
          adquirido_em?: string
          item_id?: string
          origem?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_inventario_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "pet_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_inventario_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_itens: {
        Row: {
          ativo: boolean
          criado_em: string
          descricao: string | null
          disponivel_ate: string | null
          disponivel_de: string | null
          emoji: string | null
          exclusivo: boolean
          id: string
          nome: string
          ordem: number
          preco_moedas: number | null
          raridade: string
          tenant: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          descricao?: string | null
          disponivel_ate?: string | null
          disponivel_de?: string | null
          emoji?: string | null
          exclusivo?: boolean
          id: string
          nome: string
          ordem?: number
          preco_moedas?: number | null
          raridade?: string
          tenant?: string | null
          tipo: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          descricao?: string | null
          disponivel_ate?: string | null
          disponivel_de?: string | null
          emoji?: string | null
          exclusivo?: boolean
          id?: string
          nome?: string
          ordem?: number
          preco_moedas?: number | null
          raridade?: string
          tenant?: string | null
          tipo?: string
        }
        Relationships: []
      }
      pet_nome_votos: {
        Row: {
          empresa_id: string | null
          nome_escolhido: string
          usuario_id: string
          votado_em: string
        }
        ComputedFields: never
        Insert: {
          empresa_id?: string | null
          nome_escolhido: string
          usuario_id: string
          votado_em?: string
        }
        Update: {
          empresa_id?: string | null
          nome_escolhido?: string
          usuario_id?: string
          votado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_nome_votos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_nome_votos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_recompensas: {
        Row: {
          atualizado_em: string
          dia_referencia: string
          moedas_creditadas: number
          setor_id: string | null
          usuario_id: string
          valor_resgatado: number
          valor_validado_no_momento: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          dia_referencia: string
          moedas_creditadas?: number
          setor_id?: string | null
          usuario_id: string
          valor_resgatado?: number
          valor_validado_no_momento?: number | null
        }
        Update: {
          atualizado_em?: string
          dia_referencia?: string
          moedas_creditadas?: number
          setor_id?: string | null
          usuario_id?: string
          valor_resgatado?: number
          valor_validado_no_momento?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pet_recompensas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_recompensas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_acordos: {
        Row: {
          ajuste_em: string | null
          ajuste_motivo: string | null
          ajuste_por: string | null
          ajuste_por_nome: string | null
          ajuste_valor: number | null
          atualizado_em: string
          avaliado_em: string | null
          avaliado_por: string | null
          avaliado_por_nome: string | null
          bonus_pct: number | null
          comissao_fixa: number | null
          criado_em: string
          duplicidade_autorizada: boolean
          empresa_id: string
          extra: boolean
          id: string
          nr_cliente: string
          operador_id: string
          operador_nome: string | null
          pago: boolean
          pago_em: string | null
          pago_por: string | null
          pago_por_nome: string | null
          pct_comissao: number | null
          setor_id: string | null
          status: string
          valor: number
          fn_pix_comissao_da_linha: number | null
        }
        ComputedFields: "fn_pix_comissao_da_linha"
        Insert: {
          ajuste_em?: string | null
          ajuste_motivo?: string | null
          ajuste_por?: string | null
          ajuste_por_nome?: string | null
          ajuste_valor?: number | null
          atualizado_em?: string
          avaliado_em?: string | null
          avaliado_por?: string | null
          avaliado_por_nome?: string | null
          bonus_pct?: number | null
          comissao_fixa?: number | null
          criado_em?: string
          duplicidade_autorizada?: boolean
          empresa_id: string
          extra?: boolean
          id?: string
          nr_cliente: string
          operador_id: string
          operador_nome?: string | null
          pago?: boolean
          pago_em?: string | null
          pago_por?: string | null
          pago_por_nome?: string | null
          pct_comissao?: number | null
          setor_id?: string | null
          status?: string
          valor: number
        }
        Update: {
          ajuste_em?: string | null
          ajuste_motivo?: string | null
          ajuste_por?: string | null
          ajuste_por_nome?: string | null
          ajuste_valor?: number | null
          atualizado_em?: string
          avaliado_em?: string | null
          avaliado_por?: string | null
          avaliado_por_nome?: string | null
          bonus_pct?: number | null
          comissao_fixa?: number | null
          criado_em?: string
          duplicidade_autorizada?: boolean
          empresa_id?: string
          extra?: boolean
          id?: string
          nr_cliente?: string
          operador_id?: string
          operador_nome?: string | null
          pago?: boolean
          pago_em?: string | null
          pago_por?: string | null
          pago_por_nome?: string | null
          pct_comissao?: number | null
          setor_id?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_acordos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_acordos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_acordos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_bonus: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          descricao: string | null
          empresa_id: string
          fim: string | null
          id: string
          inicio: string
          pct: number
          setor_ids: string[]
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          descricao?: string | null
          empresa_id: string
          fim?: string | null
          id?: string
          inicio: string
          pct: number
          setor_ids: string[]
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          descricao?: string | null
          empresa_id?: string
          fim?: string | null
          id?: string
          inicio?: string
          pct?: number
          setor_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_bonus_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_config: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          comissao_modo: string
          comissao_valor_fixo: number | null
          empresa_id: string
          id: string
          meta_acordos_dobra: number
          meta_modo: string
          pct: number
          permite_registro_operador: boolean
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          comissao_modo?: string
          comissao_valor_fixo?: number | null
          empresa_id: string
          id?: string
          meta_acordos_dobra?: number
          meta_modo?: string
          pct?: number
          permite_registro_operador?: boolean
          setor_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          comissao_modo?: string
          comissao_valor_fixo?: number | null
          empresa_id?: string
          id?: string
          meta_acordos_dobra?: number
          meta_modo?: string
          pct?: number
          permite_registro_operador?: boolean
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_config_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_log: {
        Row: {
          acao: string
          acordo_id: string | null
          antes: Json | null
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          depois: Json | null
          descricao: string
          empresa_id: string
          id: string
          nr_cliente: string
          operador_id: string | null
          operador_nome: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          acordo_id?: string | null
          antes?: Json | null
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          depois?: Json | null
          descricao: string
          empresa_id: string
          id?: string
          nr_cliente: string
          operador_id?: string | null
          operador_nome?: string | null
          valor?: number | null
        }
        Update: {
          acao?: string
          acordo_id?: string | null
          antes?: Json | null
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          depois?: Json | null
          descricao?: string
          empresa_id?: string
          id?: string
          nr_cliente?: string
          operador_id?: string | null
          operador_nome?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_log_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_metas: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          criado_em: string
          empresa_id: string
          equipe_id: string | null
          id: string
          mes: number
          meta_acordos: number
          meta_valor: number
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          criado_em?: string
          empresa_id: string
          equipe_id?: string | null
          id?: string
          mes: number
          meta_acordos?: number
          meta_valor?: number
          setor_id: string
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          criado_em?: string
          empresa_id?: string
          equipe_id?: string | null
          id?: string
          mes?: number
          meta_acordos?: number
          meta_valor?: number
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_metas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_metas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_nr_pedido_aprovacoes: {
        Row: {
          aprovado: boolean
          aprovador_id: string | null
          aprovador_nome: string | null
          criado_em: string
          id: string
          lado: string
          motivo: string | null
          pedido_id: string
          setor_id: string | null
        }
        ComputedFields: never
        Insert: {
          aprovado: boolean
          aprovador_id?: string | null
          aprovador_nome?: string | null
          criado_em?: string
          id?: string
          lado: string
          motivo?: string | null
          pedido_id: string
          setor_id?: string | null
        }
        Update: {
          aprovado?: boolean
          aprovador_id?: string | null
          aprovador_nome?: string | null
          criado_em?: string
          id?: string
          lado?: string
          motivo?: string | null
          pedido_id?: string
          setor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_nr_pedido_aprovacoes_aprovador_id_fkey"
            columns: ["aprovador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedido_aprovacoes_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pix_automatico_nr_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedido_aprovacoes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_nr_pedidos: {
        Row: {
          acordo_id: string | null
          conflito_acordo_id: string | null
          conflito_em: string | null
          conflito_operador: string | null
          conflito_operador_id: string | null
          conflito_setor_id: string | null
          conflito_status: string | null
          conflito_valor: number | null
          criado_em: string
          criado_por: string | null
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          decisao_motivo: string | null
          empresa_id: string
          extra: boolean
          id: string
          motivo: string | null
          nr_cliente: string
          operador_id: string
          operador_nome: string | null
          setor_id: string | null
          status: string
          valor: number
          fn_pix_nr_mantido_descricao: string | null
        }
        ComputedFields: "fn_pix_nr_mantido_descricao"
        Insert: {
          acordo_id?: string | null
          conflito_acordo_id?: string | null
          conflito_em?: string | null
          conflito_operador?: string | null
          conflito_operador_id?: string | null
          conflito_setor_id?: string | null
          conflito_status?: string | null
          conflito_valor?: number | null
          criado_em?: string
          criado_por?: string | null
          decidido_em?: string | null
          decidido_por?: string | null
          decidido_por_nome?: string | null
          decisao_motivo?: string | null
          empresa_id: string
          extra?: boolean
          id?: string
          motivo?: string | null
          nr_cliente: string
          operador_id: string
          operador_nome?: string | null
          setor_id?: string | null
          status?: string
          valor: number
        }
        Update: {
          acordo_id?: string | null
          conflito_acordo_id?: string | null
          conflito_em?: string | null
          conflito_operador?: string | null
          conflito_operador_id?: string | null
          conflito_setor_id?: string | null
          conflito_status?: string | null
          conflito_valor?: number | null
          criado_em?: string
          criado_por?: string | null
          decidido_em?: string | null
          decidido_por?: string | null
          decidido_por_nome?: string | null
          decisao_motivo?: string | null
          empresa_id?: string
          extra?: boolean
          id?: string
          motivo?: string | null
          nr_cliente?: string
          operador_id?: string
          operador_nome?: string | null
          setor_id?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_nr_pedidos_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "pix_automatico_acordos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_conflito_acordo_id_fkey"
            columns: ["conflito_acordo_id"]
            isOneToOne: false
            referencedRelation: "pix_automatico_acordos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_conflito_operador_id_fkey"
            columns: ["conflito_operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_conflito_setor_id_fkey"
            columns: ["conflito_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_decidido_por_fkey"
            columns: ["decidido_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_pedidos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_nr_registro: {
        Row: {
          acordo_id: string | null
          atualizado_em: string
          avaliado_em: string | null
          avaliado_por: string | null
          avaliado_por_nome: string | null
          criado_em: string
          empresa_id: string
          id: string
          nr_cliente: string
          nr_normalizado: string
          operador_id: string | null
          operador_nome: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          acordo_id?: string | null
          atualizado_em?: string
          avaliado_em?: string | null
          avaliado_por?: string | null
          avaliado_por_nome?: string | null
          criado_em?: string
          empresa_id: string
          id?: string
          nr_cliente: string
          nr_normalizado: string
          operador_id?: string | null
          operador_nome?: string | null
          status?: string
        }
        Update: {
          acordo_id?: string | null
          atualizado_em?: string
          avaliado_em?: string | null
          avaliado_por?: string | null
          avaliado_por_nome?: string | null
          criado_em?: string
          empresa_id?: string
          id?: string
          nr_cliente?: string
          nr_normalizado?: string
          operador_id?: string | null
          operador_nome?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_nr_registro_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "pix_automatico_acordos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_nr_registro_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_premiacoes_pagamento: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          empresa_id: string
          id: number
          mes: string
          operador_id: string
          operador_nome: string
          pago: boolean
          pago_em: string | null
          pago_por: string | null
          pago_por_nome: string | null
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          empresa_id: string
          id?: never
          mes: string
          operador_id: string
          operador_nome: string
          pago?: boolean
          pago_em?: string | null
          pago_por?: string | null
          pago_por_nome?: string | null
          valor_pago?: number | null
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          empresa_id?: string
          id?: never
          mes?: string
          operador_id?: string
          operador_nome?: string
          pago?: boolean
          pago_em?: string | null
          pago_por?: string | null
          pago_por_nome?: string | null
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_premiacoes_pagamento_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_premiacoes_pagamento_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_premiacoes_pagamento_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_premiacoes_pagamento_pago_por_fkey"
            columns: ["pago_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_automatico_saldos: {
        Row: {
          acordo_id: string | null
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          id: string
          motivo: string | null
          operador_id: string
          operador_nome: string | null
          reservado_em: string | null
          setor_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          acordo_id?: string | null
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id: string
          id?: string
          motivo?: string | null
          operador_id: string
          operador_nome?: string | null
          reservado_em?: string | null
          setor_id?: string | null
          valor: number
        }
        Update: {
          acordo_id?: string | null
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          empresa_id?: string
          id?: string
          motivo?: string | null
          operador_id?: string
          operador_nome?: string | null
          reservado_em?: string | null
          setor_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pix_automatico_saldos_acordo_id_fkey"
            columns: ["acordo_id"]
            isOneToOne: false
            referencedRelation: "pix_automatico_acordos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_saldos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_saldos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pix_automatico_saldos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      player_musicas_config: {
        Row: {
          id: boolean
          liberado_em: string | null
          mudado_em: string | null
          mudado_por: string | null
          sem_setor: boolean
          setores: string[]
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          liberado_em?: string | null
          mudado_em?: string | null
          mudado_por?: string | null
          sem_setor?: boolean
          setores?: string[]
        }
        Update: {
          id?: boolean
          liberado_em?: string | null
          mudado_em?: string | null
          mudado_por?: string | null
          sem_setor?: boolean
          setores?: string[]
        }
        Relationships: []
      }
      player_musicas_respostas: {
        Row: {
          devolvida_em: string | null
          devolvida_por: string | null
          enviada_em: string
          motivo: string | null
          musicas: NonNullable<Json>
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          devolvida_em?: string | null
          devolvida_por?: string | null
          enviada_em?: string
          motivo?: string | null
          musicas: NonNullable<Json>
          perfil_id: string
        }
        Update: {
          devolvida_em?: string | null
          devolvida_por?: string | null
          enviada_em?: string
          motivo?: string | null
          musicas?: NonNullable<Json>
          perfil_id?: string
        }
        Relationships: []
      }
      pp_relatorio_conciliacoes: {
        Row: {
          acordo: string
          cofen: number
          coren: number
          data: string
          data_pagamento: string
          empresa_id: string
          forma: string
          ia: string
          id_baixa: string
          parcela: string
          pp: number
          total: number
          uf: string
        }
        ComputedFields: never
        Insert: {
          acordo: string
          cofen: number
          coren: number
          data: string
          data_pagamento: string
          empresa_id: string
          forma: string
          ia: string
          id_baixa: string
          parcela: string
          pp: number
          total: number
          uf: string
        }
        Update: {
          acordo?: string
          cofen?: number
          coren?: number
          data?: string
          data_pagamento?: string
          empresa_id?: string
          forma?: string
          ia?: string
          id_baixa?: string
          parcela?: string
          pp?: number
          total?: number
          uf?: string
        }
        Relationships: [
          {
            foreignKeyName: "pp_relatorio_conciliacoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      pp_relatorio_pagamentos: {
        Row: {
          acordo: string
          cofen: number
          coren: number
          data: string
          data_pagamento: string
          empresa_id: string
          forma: string
          ia: string
          id_baixa: string
          parcela: string
          pp: number
          total: number
          uf: string
        }
        ComputedFields: never
        Insert: {
          acordo: string
          cofen: number
          coren: number
          data: string
          data_pagamento: string
          empresa_id: string
          forma: string
          ia: string
          id_baixa: string
          parcela: string
          pp: number
          total: number
          uf: string
        }
        Update: {
          acordo?: string
          cofen?: number
          coren?: number
          data?: string
          data_pagamento?: string
          empresa_id?: string
          forma?: string
          ia?: string
          id_baixa?: string
          parcela?: string
          pp?: number
          total?: number
          uf?: string
        }
        Relationships: [
          {
            foreignKeyName: "pp_relatorio_pagamentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      presenca_online: {
        Row: {
          empresa_id: string | null
          saindo_em: string | null
          user_id: string
          visto_em: string
        }
        ComputedFields: never
        Insert: {
          empresa_id?: string | null
          saindo_em?: string | null
          user_id: string
          visto_em?: string
        }
        Update: {
          empresa_id?: string | null
          saindo_em?: string | null
          user_id?: string
          visto_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "presenca_online_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      profissionais: {
        Row: {
          atualizado_em: string
          codigo: string
          criado_em: string
          empresa_id: string
          estado_uf: string | null
          id: string
          nome: string
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          codigo: string
          criado_em?: string
          empresa_id: string
          estado_uf?: string | null
          id?: string
          nome: string
          telefone?: string | null
        }
        Update: {
          atualizado_em?: string
          codigo?: string
          criado_em?: string
          empresa_id?: string
          estado_uf?: string | null
          id?: string
          nome?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profissionais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      push_chat_fila: {
        Row: {
          conversa_id: string
          criada_em: string
          id: number
          mensagem_id: string
          perfil_id: string
          situacao: string
          tratada_em: string | null
        }
        ComputedFields: never
        Insert: {
          conversa_id: string
          criada_em?: string
          id?: never
          mensagem_id: string
          perfil_id: string
          situacao?: string
          tratada_em?: string | null
        }
        Update: {
          conversa_id?: string
          criada_em?: string
          id?: never
          mensagem_id?: string
          perfil_id?: string
          situacao?: string
          tratada_em?: string | null
        }
        Relationships: []
      }
      push_config: {
        Row: {
          ativo: boolean
          avisar_meta_equipe: boolean
          avisar_meta_operador: boolean
          avisar_meta_setor: boolean
          chat: boolean
          corte: number
          id: boolean
          janela_dias: number
          resumo_equipe: boolean
          resumo_setor: boolean
          saida_espera_min: number
          saida_limite_massa: number
          segredo: string
          url_funcao: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          avisar_meta_equipe?: boolean
          avisar_meta_operador?: boolean
          avisar_meta_setor?: boolean
          chat?: boolean
          corte?: number
          id?: boolean
          janela_dias?: number
          resumo_equipe?: boolean
          resumo_setor?: boolean
          saida_espera_min?: number
          saida_limite_massa?: number
          segredo: string
          url_funcao: string
        }
        Update: {
          ativo?: boolean
          avisar_meta_equipe?: boolean
          avisar_meta_operador?: boolean
          avisar_meta_setor?: boolean
          chat?: boolean
          corte?: number
          id?: boolean
          janela_dias?: number
          resumo_equipe?: boolean
          resumo_setor?: boolean
          saida_espera_min?: number
          saida_limite_massa?: number
          segredo?: string
          url_funcao?: string
        }
        Relationships: []
      }
      push_equipes_verificar: {
        Row: {
          criada_em: string
          empresa_id: string
          mes: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          empresa_id: string
          mes: string
        }
        Update: {
          criada_em?: string
          empresa_id?: string
          mes?: string
        }
        Relationships: []
      }
      push_fila: {
        Row: {
          codigo: string
          criada_em: string
          data_pagamento: string
          empresa_id: string
          enviado_em: string | null
          forma_detalhe: string | null
          forma_pagamento: string
          id: number
          nome_cliente: string | null
          operador_usuario: string
          pego_em: string | null
          perfil_id: string
          situacao: string | null
          tentativas: number
          valor: number
          valor_ho: number
        }
        ComputedFields: never
        Insert: {
          codigo: string
          criada_em?: string
          data_pagamento: string
          empresa_id: string
          enviado_em?: string | null
          forma_detalhe?: string | null
          forma_pagamento: string
          id?: never
          nome_cliente?: string | null
          operador_usuario: string
          pego_em?: string | null
          perfil_id: string
          situacao?: string | null
          tentativas?: number
          valor?: number
          valor_ho?: number
        }
        Update: {
          codigo?: string
          criada_em?: string
          data_pagamento?: string
          empresa_id?: string
          enviado_em?: string | null
          forma_detalhe?: string | null
          forma_pagamento?: string
          id?: never
          nome_cliente?: string | null
          operador_usuario?: string
          pego_em?: string | null
          perfil_id?: string
          situacao?: string | null
          tentativas?: number
          valor?: number
          valor_ho?: number
        }
        Relationships: []
      }
      push_inscricoes: {
        Row: {
          aparelho: string | null
          auth: string
          criada_em: string
          empresa_id: string
          endpoint: string
          falhas: number
          id: string
          p256dh: string
          perfil_id: string
          ultimo_envio_em: string | null
        }
        ComputedFields: never
        Insert: {
          aparelho?: string | null
          auth: string
          criada_em?: string
          empresa_id: string
          endpoint: string
          falhas?: number
          id?: string
          p256dh: string
          perfil_id: string
          ultimo_envio_em?: string | null
        }
        Update: {
          aparelho?: string | null
          auth?: string
          criada_em?: string
          empresa_id?: string
          endpoint?: string
          falhas?: number
          id?: string
          p256dh?: string
          perfil_id?: string
          ultimo_envio_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_inscricoes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      push_marcos_equipe: {
        Row: {
          batida_em: string
          empresa_id: string
          equipe_id: string
          mes: string
          origem: string
        }
        ComputedFields: never
        Insert: {
          batida_em?: string
          empresa_id: string
          equipe_id: string
          mes: string
          origem?: string
        }
        Update: {
          batida_em?: string
          empresa_id?: string
          equipe_id?: string
          mes?: string
          origem?: string
        }
        Relationships: []
      }
      push_marcos_operador: {
        Row: {
          batida_em: string
          empresa_id: string
          faixa: number
          mes: string
          origem: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          batida_em?: string
          empresa_id: string
          faixa: number
          mes: string
          origem?: string
          perfil_id: string
        }
        Update: {
          batida_em?: string
          empresa_id?: string
          faixa?: number
          mes?: string
          origem?: string
          perfil_id?: string
        }
        Relationships: []
      }
      push_marcos_setor: {
        Row: {
          batida_em: string
          empresa_id: string
          mes: string
          origem: string
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          batida_em?: string
          empresa_id: string
          mes: string
          origem?: string
          setor_id: string
        }
        Update: {
          batida_em?: string
          empresa_id?: string
          mes?: string
          origem?: string
          setor_id?: string
        }
        Relationships: []
      }
      push_preferencias: {
        Row: {
          atualizado_em: string
          meta_equipe: boolean | null
          metas_operadores: boolean | null
          perfil_id: string
          resumo_equipe: boolean | null
          setor_meta: boolean | null
          setor_metas_equipes: boolean | null
          setor_metas_operadores: boolean | null
          setor_resumo: boolean | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          meta_equipe?: boolean | null
          metas_operadores?: boolean | null
          perfil_id: string
          resumo_equipe?: boolean | null
          setor_meta?: boolean | null
          setor_metas_equipes?: boolean | null
          setor_metas_operadores?: boolean | null
          setor_resumo?: boolean | null
        }
        Update: {
          atualizado_em?: string
          meta_equipe?: boolean | null
          metas_operadores?: boolean | null
          perfil_id?: string
          resumo_equipe?: boolean | null
          setor_meta?: boolean | null
          setor_metas_equipes?: boolean | null
          setor_metas_operadores?: boolean | null
          setor_resumo?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "push_preferencias_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      push_resumo_equipe: {
        Row: {
          avisado_em: string
          dia: string
          equipe_id: string
          pico: number
          qtd_pico: number
        }
        ComputedFields: never
        Insert: {
          avisado_em?: string
          dia: string
          equipe_id: string
          pico?: number
          qtd_pico?: number
        }
        Update: {
          avisado_em?: string
          dia?: string
          equipe_id?: string
          pico?: number
          qtd_pico?: number
        }
        Relationships: []
      }
      push_resumo_setor: {
        Row: {
          avisado_em: string
          dia: string
          pico: number
          qtd_pico: number
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          avisado_em?: string
          dia: string
          pico?: number
          qtd_pico?: number
          setor_id: string
        }
        Update: {
          avisado_em?: string
          dia?: string
          pico?: number
          qtd_pico?: number
          setor_id?: string
        }
        Relationships: []
      }
      push_saidas: {
        Row: {
          codigo: string
          criada_em: string
          data_pagamento: string
          empresa_id: string
          enviado_em: string | null
          forma_detalhe: string | null
          forma_pagamento: string
          id: number
          motivo: string
          nome_cliente: string | null
          pego_em: string | null
          perfil_id: string
          situacao: string | null
          tentativas: number
          valor: number
          valor_ho: number
          verificar_apos: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          criada_em?: string
          data_pagamento: string
          empresa_id: string
          enviado_em?: string | null
          forma_detalhe?: string | null
          forma_pagamento: string
          id?: never
          motivo: string
          nome_cliente?: string | null
          pego_em?: string | null
          perfil_id: string
          situacao?: string | null
          tentativas?: number
          valor?: number
          valor_ho?: number
          verificar_apos: string
        }
        Update: {
          codigo?: string
          criada_em?: string
          data_pagamento?: string
          empresa_id?: string
          enviado_em?: string | null
          forma_detalhe?: string | null
          forma_pagamento?: string
          id?: never
          motivo?: string
          nome_cliente?: string | null
          pego_em?: string | null
          perfil_id?: string
          situacao?: string | null
          tentativas?: number
          valor?: number
          valor_ho?: number
          verificar_apos?: string
        }
        Relationships: []
      }
      radio: {
        Row: {
          anterior: Json | null
          atual: Json | null
          atualizado_em: string
          candidatas: NonNullable<Json>
          id: number
          inicia_em: string | null
          no_ar: boolean
          no_ar_desde: string | null
          rodada: number
        }
        ComputedFields: never
        Insert: {
          anterior?: Json | null
          atual?: Json | null
          atualizado_em?: string
          candidatas?: NonNullable<Json>
          id?: number
          inicia_em?: string | null
          no_ar?: boolean
          no_ar_desde?: string | null
          rodada?: number
        }
        Update: {
          anterior?: Json | null
          atual?: Json | null
          atualizado_em?: string
          candidatas?: NonNullable<Json>
          id?: number
          inicia_em?: string | null
          no_ar?: boolean
          no_ar_desde?: string | null
          rodada?: number
        }
        Relationships: []
      }
      radio_estilos: {
        Row: {
          ativo: boolean
          criado_em: string
          id: number
          importado_em: string | null
          nome: string
          playlist: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id?: number
          importado_em?: string | null
          nome: string
          playlist?: string | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: number
          importado_em?: string | null
          nome?: string
          playlist?: string | null
        }
        Relationships: []
      }
      radio_musicas: {
        Row: {
          ativa: boolean
          canal: string
          capa: string | null
          duracao_s: number
          estilo_id: number
          titulo: string
          tocou_em: string | null
          video: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          canal?: string
          capa?: string | null
          duracao_s: number
          estilo_id: number
          titulo: string
          tocou_em?: string | null
          video: string
        }
        Update: {
          ativa?: boolean
          canal?: string
          capa?: string | null
          duracao_s?: number
          estilo_id?: number
          titulo?: string
          tocou_em?: string | null
          video?: string
        }
        Relationships: [
          {
            foreignKeyName: "radio_musicas_estilo_id_fkey"
            columns: ["estilo_id"]
            isOneToOne: false
            referencedRelation: "radio_estilos"
            referencedColumns: ["id"]
          },
        ]
      }
      radio_votos: {
        Row: {
          perfil_id: string
          rodada: number
          video: string
          votou_em: string
        }
        ComputedFields: never
        Insert: {
          perfil_id: string
          rodada: number
          video: string
          votou_em?: string
        }
        Update: {
          perfil_id?: string
          rodada?: number
          video?: string
          votou_em?: string
        }
        Relationships: []
      }
      ranking_quitacao_acordos: {
        Row: {
          cod_acordo: string
          data_quitacao: string
          empresa_id: string
          importado_em: string
          importado_por: string | null
          mes: string
          operador_id: string | null
          operador_usuario: string
          tipo: string | null
          valor_acordo: number
        }
        ComputedFields: never
        Insert: {
          cod_acordo: string
          data_quitacao: string
          empresa_id: string
          importado_em?: string
          importado_por?: string | null
          mes: string
          operador_id?: string | null
          operador_usuario: string
          tipo?: string | null
          valor_acordo: number
        }
        Update: {
          cod_acordo?: string
          data_quitacao?: string
          empresa_id?: string
          importado_em?: string
          importado_por?: string | null
          mes?: string
          operador_id?: string | null
          operador_usuario?: string
          tipo?: string | null
          valor_acordo?: number
        }
        Relationships: [
          {
            foreignKeyName: "ranking_quitacao_acordos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ranking_quitacao_acordos_importado_por_fkey"
            columns: ["importado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ranking_quitacao_acordos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      ranking_quitacao_setores: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          config: NonNullable<Json>
          empresa_id: string
          premios: number[]
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          config?: NonNullable<Json>
          empresa_id: string
          premios?: number[]
          setor_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          config?: NonNullable<Json>
          empresa_id?: string
          premios?: number[]
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ranking_quitacao_setores_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ranking_quitacao_setores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ranking_quitacao_setores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      realtime_sinal_fila: {
        Row: {
          criado_em: string
          id: number
          payload: NonNullable<Json>
          topico: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: never
          payload: NonNullable<Json>
          topico: string
        }
        Update: {
          criado_em?: string
          id?: never
          payload?: NonNullable<Json>
          topico?: string
        }
        Relationships: []
      }
      realtime_sinal_ultimo: {
        Row: {
          enviado_em: string
          topico: string
        }
        ComputedFields: never
        Insert: {
          enviado_em: string
          topico: string
        }
        Update: {
          enviado_em?: string
          topico?: string
        }
        Relationships: []
      }
      relatorio_assinaturas: {
        Row: {
          colunas: string[]
          empresa_id: string
          importacoes: number
          primeira_vez: string
          tipo: string
          visto_em: string
          visto_por_id: string | null
        }
        ComputedFields: never
        Insert: {
          colunas: string[]
          empresa_id: string
          importacoes?: number
          primeira_vez?: string
          tipo: string
          visto_em?: string
          visto_por_id?: string | null
        }
        Update: {
          colunas?: string[]
          empresa_id?: string
          importacoes?: number
          primeira_vez?: string
          tipo?: string
          visto_em?: string
          visto_por_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "relatorio_assinaturas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_assinaturas_visto_por_id_fkey"
            columns: ["visto_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorio_setor_linhas: {
        Row: {
          cod_cliente: string | null
          data_pagamento: string
          data_vencimento: string | null
          empresa_id: string
          franquia: string | null
          id: number
          lote_id: string
          mes_referencia: string
          nr_documento: string
          parcela: number | null
          relatorio: string
          setor_id: string
          status: string | null
          tipo: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          cod_cliente?: string | null
          data_pagamento: string
          data_vencimento?: string | null
          empresa_id: string
          franquia?: string | null
          id?: never
          lote_id: string
          mes_referencia: string
          nr_documento: string
          parcela?: number | null
          relatorio: string
          setor_id: string
          status?: string | null
          tipo?: string | null
          valor: number
        }
        Update: {
          cod_cliente?: string | null
          data_pagamento?: string
          data_vencimento?: string | null
          empresa_id?: string
          franquia?: string | null
          id?: never
          lote_id?: string
          mes_referencia?: string
          nr_documento?: string
          parcela?: number | null
          relatorio?: string
          setor_id?: string
          status?: string | null
          tipo?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "relatorio_setor_linhas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_setor_linhas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "relatorio_setor_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_setor_linhas_setor_id_relatorio_fkey"
            columns: ["setor_id", "relatorio"]
            isOneToOne: false
            referencedRelation: "setor_relatorios"
            referencedColumns: ["setor_id", "relatorio"]
          },
        ]
      }
      relatorio_setor_lotes: {
        Row: {
          arquivo_nome: string | null
          empresa_id: string
          id: string
          ignoradas_59: number
          importado_em: string
          importado_por_id: string | null
          linhas: number
          mes_referencia: string
          primeiro_pagamento: string | null
          relatorio: string
          setor_id: string
          ultimo_pagamento: string | null
          valor_anterior: number
          valor_ignorado_59: number
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string | null
          empresa_id: string
          id?: string
          ignoradas_59?: number
          importado_em?: string
          importado_por_id?: string | null
          linhas: number
          mes_referencia: string
          primeiro_pagamento?: string | null
          relatorio: string
          setor_id: string
          ultimo_pagamento?: string | null
          valor_anterior?: number
          valor_ignorado_59?: number
          valor_total: number
        }
        Update: {
          arquivo_nome?: string | null
          empresa_id?: string
          id?: string
          ignoradas_59?: number
          importado_em?: string
          importado_por_id?: string | null
          linhas?: number
          mes_referencia?: string
          primeiro_pagamento?: string | null
          relatorio?: string
          setor_id?: string
          ultimo_pagamento?: string | null
          valor_anterior?: number
          valor_ignorado_59?: number
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "relatorio_setor_lotes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_setor_lotes_importado_por_id_fkey"
            columns: ["importado_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_setor_lotes_setor_id_relatorio_fkey"
            columns: ["setor_id", "relatorio"]
            isOneToOne: false
            referencedRelation: "setor_relatorios"
            referencedColumns: ["setor_id", "relatorio"]
          },
        ]
      }
      relatorio_validacoes_dia: {
        Row: {
          dia_referencia: string
          empresa_id: string
          id: string
          origem: string
          qtd_registros_validados: number
          setor_id: string
          validado_em: string
          validado_por: string | null
          valor_validado: number
        }
        ComputedFields: never
        Insert: {
          dia_referencia: string
          empresa_id: string
          id?: string
          origem: string
          qtd_registros_validados?: number
          setor_id: string
          validado_em?: string
          validado_por?: string | null
          valor_validado?: number
        }
        Update: {
          dia_referencia?: string
          empresa_id?: string
          id?: string
          origem?: string
          qtd_registros_validados?: number
          setor_id?: string
          validado_em?: string
          validado_por?: string | null
          valor_validado?: number
        }
        Relationships: [
          {
            foreignKeyName: "relatorio_validacoes_dia_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_validacoes_dia_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_validacoes_dia_validado_por_fkey"
            columns: ["validado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      rh_celulas: {
        Row: {
          ativo: boolean
          criado_em: string
          empresa_id: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          empresa_id: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          empresa_id?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "rh_celulas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      rh_config_setores: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          celula_id: string
          criado_em: string
          empresa_id: string
          id: string
          setor_id: string
          tipo_remuneracao: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          celula_id: string
          criado_em?: string
          empresa_id: string
          id?: string
          setor_id: string
          tipo_remuneracao: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          celula_id?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          setor_id?: string
          tipo_remuneracao?: string
        }
        Relationships: [
          {
            foreignKeyName: "rh_config_setores_celula_id_fkey"
            columns: ["celula_id"]
            isOneToOne: false
            referencedRelation: "rh_celulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rh_config_setores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rh_config_setores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      rh_dados_operadores: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          cracha: string | null
          criado_em: string
          empresa_id: string
          id: string
          operador_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          cracha?: string | null
          criado_em?: string
          empresa_id: string
          id?: string
          operador_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          atualizado_por_nome?: string | null
          cracha?: string | null
          criado_em?: string
          empresa_id?: string
          id?: string
          operador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rh_dados_operadores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rh_dados_operadores_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      rh_eventos: {
        Row: {
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          descricao: string
          empresa_id: string
          equipe_id: string | null
          escopo: string
          fechamento_id: string
          id: string
          lancamento_id: string | null
          motivo: string | null
          setor_id: string | null
          tipo: string
          valor_anterior: number | null
          valor_novo: number | null
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          descricao: string
          empresa_id: string
          equipe_id?: string | null
          escopo: string
          fechamento_id: string
          id?: string
          lancamento_id?: string | null
          motivo?: string | null
          setor_id?: string | null
          tipo: string
          valor_anterior?: number | null
          valor_novo?: number | null
        }
        Update: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          descricao?: string
          empresa_id?: string
          equipe_id?: string | null
          escopo?: string
          fechamento_id?: string
          id?: string
          lancamento_id?: string | null
          motivo?: string | null
          setor_id?: string | null
          tipo?: string
          valor_anterior?: number | null
          valor_novo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rh_eventos_fechamento_id_fkey"
            columns: ["fechamento_id"]
            isOneToOne: false
            referencedRelation: "rh_fechamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rh_eventos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "rh_lancamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      rh_fechamentos: {
        Row: {
          aberto_em: string
          aberto_por: string | null
          aberto_por_nome: string | null
          atualizado_em: string
          competencia: string
          criado_em: string
          empresa_id: string
          finalizado_em: string | null
          finalizado_por: string | null
          finalizado_por_nome: string | null
          id: string
          mes_apuracao: string
          observacao: string | null
          prazo: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          aberto_em?: string
          aberto_por?: string | null
          aberto_por_nome?: string | null
          atualizado_em?: string
          competencia: string
          criado_em?: string
          empresa_id: string
          finalizado_em?: string | null
          finalizado_por?: string | null
          finalizado_por_nome?: string | null
          id?: string
          mes_apuracao: string
          observacao?: string | null
          prazo?: string | null
          status?: string
        }
        Update: {
          aberto_em?: string
          aberto_por?: string | null
          aberto_por_nome?: string | null
          atualizado_em?: string
          competencia?: string
          criado_em?: string
          empresa_id?: string
          finalizado_em?: string | null
          finalizado_por?: string | null
          finalizado_por_nome?: string | null
          id?: string
          mes_apuracao?: string
          observacao?: string | null
          prazo?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rh_fechamentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      rh_lancamentos: {
        Row: {
          atualizado_em: string
          celula_snapshot: string
          cracha_snapshot: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          devolucao_escopo: string | null
          dispensado: boolean
          dispensado_por: string | null
          dispensado_por_nome: string | null
          empresa_id: string
          enviado_em: string | null
          equipe_id_snapshot: string | null
          equipe_nome_snapshot: string | null
          fechamento_id: string
          id: string
          meta_snapshot: number | null
          motivo_devolucao: string | null
          motivo_dispensa: string | null
          nome_snapshot: string
          observacao: string | null
          operador_id: string
          percentual_snapshot: number | null
          preenchido_em: string | null
          preenchido_por: string | null
          preenchido_por_nome: string | null
          recebido_snapshot: number | null
          setor_id_snapshot: string
          setor_nome_snapshot: string
          status: string
          tipo_remuneracao_snapshot: string
          validado_em: string | null
          validado_por: string | null
          validado_por_nome: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          celula_snapshot: string
          cracha_snapshot?: string | null
          criado_em?: string
          decidido_em?: string | null
          decidido_por?: string | null
          decidido_por_nome?: string | null
          devolucao_escopo?: string | null
          dispensado?: boolean
          dispensado_por?: string | null
          dispensado_por_nome?: string | null
          empresa_id: string
          enviado_em?: string | null
          equipe_id_snapshot?: string | null
          equipe_nome_snapshot?: string | null
          fechamento_id: string
          id?: string
          meta_snapshot?: number | null
          motivo_devolucao?: string | null
          motivo_dispensa?: string | null
          nome_snapshot: string
          observacao?: string | null
          operador_id: string
          percentual_snapshot?: number | null
          preenchido_em?: string | null
          preenchido_por?: string | null
          preenchido_por_nome?: string | null
          recebido_snapshot?: number | null
          setor_id_snapshot: string
          setor_nome_snapshot: string
          status?: string
          tipo_remuneracao_snapshot: string
          validado_em?: string | null
          validado_por?: string | null
          validado_por_nome?: string | null
          valor?: number | null
        }
        Update: {
          atualizado_em?: string
          celula_snapshot?: string
          cracha_snapshot?: string | null
          criado_em?: string
          decidido_em?: string | null
          decidido_por?: string | null
          decidido_por_nome?: string | null
          devolucao_escopo?: string | null
          dispensado?: boolean
          dispensado_por?: string | null
          dispensado_por_nome?: string | null
          empresa_id?: string
          enviado_em?: string | null
          equipe_id_snapshot?: string | null
          equipe_nome_snapshot?: string | null
          fechamento_id?: string
          id?: string
          meta_snapshot?: number | null
          motivo_devolucao?: string | null
          motivo_dispensa?: string | null
          nome_snapshot?: string
          observacao?: string | null
          operador_id?: string
          percentual_snapshot?: number | null
          preenchido_em?: string | null
          preenchido_por?: string | null
          preenchido_por_nome?: string | null
          recebido_snapshot?: number | null
          setor_id_snapshot?: string
          setor_nome_snapshot?: string
          status?: string
          tipo_remuneracao_snapshot?: string
          validado_em?: string | null
          validado_por?: string | null
          validado_por_nome?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rh_lancamentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rh_lancamentos_fechamento_id_fkey"
            columns: ["fechamento_id"]
            isOneToOne: false
            referencedRelation: "rh_fechamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rh_lancamentos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      senha_inicial_liberacao: {
        Row: {
          id: number
          liberado_em: string
          liberado_por: string | null
          liberado_por_nome: string | null
          prazo_em: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          liberado_em?: string
          liberado_por?: string | null
          liberado_por_nome?: string | null
          prazo_em?: string
        }
        Update: {
          id?: number
          liberado_em?: string
          liberado_por?: string | null
          liberado_por_nome?: string | null
          prazo_em?: string
        }
        Relationships: []
      }
      senha_pedidos: {
        Row: {
          alvo_cargo: string | null
          alvo_id: string | null
          alvo_nome: string
          alvo_setor_id: string | null
          alvo_usuario: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por_id: string | null
          decidido_por_nome: string | null
          empresa_id: string
          erro: string | null
          expira_em: string | null
          id: string
          motivo: string | null
          motivo_recusa: string | null
          movido_em: string
          reservado_em: string | null
          reservado_por: string | null
          senha_provisoria: string | null
          solicitante_cargo: string | null
          solicitante_id: string | null
          solicitante_nome: string
          solicitante_setor_id: string | null
          status: string
          trocada_em: string | null
        }
        ComputedFields: never
        Insert: {
          alvo_cargo?: string | null
          alvo_id?: string | null
          alvo_nome: string
          alvo_setor_id?: string | null
          alvo_usuario?: string | null
          criado_em?: string
          decidido_em?: string | null
          decidido_por_id?: string | null
          decidido_por_nome?: string | null
          empresa_id: string
          erro?: string | null
          expira_em?: string | null
          id?: string
          motivo?: string | null
          motivo_recusa?: string | null
          movido_em?: string
          reservado_em?: string | null
          reservado_por?: string | null
          senha_provisoria?: string | null
          solicitante_cargo?: string | null
          solicitante_id?: string | null
          solicitante_nome: string
          solicitante_setor_id?: string | null
          status?: string
          trocada_em?: string | null
        }
        Update: {
          alvo_cargo?: string | null
          alvo_id?: string | null
          alvo_nome?: string
          alvo_setor_id?: string | null
          alvo_usuario?: string | null
          criado_em?: string
          decidido_em?: string | null
          decidido_por_id?: string | null
          decidido_por_nome?: string | null
          empresa_id?: string
          erro?: string | null
          expira_em?: string | null
          id?: string
          motivo?: string | null
          motivo_recusa?: string | null
          movido_em?: string
          reservado_em?: string | null
          reservado_por?: string | null
          senha_provisoria?: string | null
          solicitante_cargo?: string | null
          solicitante_id?: string | null
          solicitante_nome?: string
          solicitante_setor_id?: string | null
          status?: string
          trocada_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "senha_pedidos_alvo_id_fkey"
            columns: ["alvo_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "senha_pedidos_alvo_setor_id_fkey"
            columns: ["alvo_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "senha_pedidos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "senha_pedidos_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "senha_pedidos_solicitante_setor_id_fkey"
            columns: ["solicitante_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      setor_divisao_equipes: {
        Row: {
          criado_em: string
          divisao_id: string
          empresa_id: string
          equipe_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          divisao_id: string
          empresa_id: string
          equipe_id: string
        }
        Update: {
          criado_em?: string
          divisao_id?: string
          empresa_id?: string
          equipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "setor_divisao_equipes_divisao_id_fkey"
            columns: ["divisao_id"]
            isOneToOne: false
            referencedRelation: "setor_divisoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_divisao_equipes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_divisao_equipes_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: true
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
        ]
      }
      setor_divisao_recebedores: {
        Row: {
          criado_em: string
          divisao_id: string
          empresa_id: string
          setor_id: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          divisao_id: string
          empresa_id: string
          setor_id: string
          usuario: string
        }
        Update: {
          criado_em?: string
          divisao_id?: string
          empresa_id?: string
          setor_id?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "setor_divisao_recebedores_divisao_id_fkey"
            columns: ["divisao_id"]
            isOneToOne: false
            referencedRelation: "setor_divisoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_divisao_recebedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_divisao_recebedores_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      setor_divisoes: {
        Row: {
          ativo: boolean
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          nome: string
          ordem: number
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          id?: string
          nome: string
          ordem?: number
          setor_id: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          ordem?: number
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "setor_divisoes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_divisoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_divisoes_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      setor_relatorios: {
        Row: {
          ativo: boolean
          criado_em: string
          criado_por_id: string | null
          empresa_id: string
          relatorio: string
          setor_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          criado_por_id?: string | null
          empresa_id: string
          relatorio: string
          setor_id: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          criado_por_id?: string | null
          empresa_id?: string
          relatorio?: string
          setor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "setor_relatorios_criado_por_id_fkey"
            columns: ["criado_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_relatorios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setor_relatorios_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      setores: {
        Row: {
          alternativo: boolean
          ativo: boolean
          atualizado_em: string
          cidade_id: string | null
          codigo_erp: string | null
          codigos_erp_extras: string[]
          criado_em: string
          descricao: string | null
          empresa_id: string
          excluido_em: string | null
          foto_receptivo_url: string | null
          foto_url: string | null
          id: string
          nome: string
          regra: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          alternativo?: boolean
          ativo?: boolean
          atualizado_em?: string
          cidade_id?: string | null
          codigo_erp?: string | null
          codigos_erp_extras?: string[]
          criado_em?: string
          descricao?: string | null
          empresa_id: string
          excluido_em?: string | null
          foto_receptivo_url?: string | null
          foto_url?: string | null
          id?: string
          nome: string
          regra?: string | null
          tipo?: string
        }
        Update: {
          alternativo?: boolean
          ativo?: boolean
          atualizado_em?: string
          cidade_id?: string | null
          codigo_erp?: string | null
          codigos_erp_extras?: string[]
          criado_em?: string
          descricao?: string | null
          empresa_id?: string
          excluido_em?: string | null
          foto_receptivo_url?: string | null
          foto_url?: string | null
          id?: string
          nome?: string
          regra?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "setores_cidade_fkey"
            columns: ["cidade_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "rh_celulas"
            referencedColumns: ["id", "empresa_id"]
          },
          {
            foreignKeyName: "setores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sirene_agendamentos: {
        Row: {
          ativo: boolean
          atualizado_em: string
          cor: string
          criado_por: string | null
          descricao: string | null
          dias: number[]
          duracao_s: number
          equipe_ids: string[]
          hora: string
          id: string
          setor_ids: string[]
          volume: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          cor?: string
          criado_por?: string | null
          descricao?: string | null
          dias?: number[]
          duracao_s?: number
          equipe_ids?: string[]
          hora: string
          id?: string
          setor_ids?: string[]
          volume?: number
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          cor?: string
          criado_por?: string | null
          descricao?: string | null
          dias?: number[]
          duracao_s?: number
          equipe_ids?: string[]
          hora?: string
          id?: string
          setor_ids?: string[]
          volume?: number
        }
        Relationships: []
      }
      sirene_toques: {
        Row: {
          cor: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          duracao_s: number
          equipe_ids: string[]
          id: string
          setor_ids: string[]
          toca_em: string
          volume: number
        }
        ComputedFields: never
        Insert: {
          cor: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          duracao_s?: number
          equipe_ids?: string[]
          id?: string
          setor_ids?: string[]
          toca_em: string
          volume?: number
        }
        Update: {
          cor?: string
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          duracao_s?: number
          equipe_ids?: string[]
          id?: string
          setor_ids?: string[]
          toca_em?: string
          volume?: number
        }
        Relationships: []
      }
      solicitacoes_whatsapp: {
        Row: {
          atualizado_em: string
          categoria: string
          codigo_cliente: string
          criado_em: string
          empresa_id: string
          equipe_id: string | null
          estado_uf: string | null
          finalizado_em: string | null
          id: string
          iniciado_em: string | null
          mensagem: string
          msg_expurgado_em: string | null
          msg_expurgar_em: string | null
          msg_tem_cpf: boolean
          nao_concluido_em: string | null
          nome_cliente: string | null
          responsavel_id: string | null
          setor_id: string | null
          solicitante_id: string
          status: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          categoria: string
          codigo_cliente: string
          criado_em?: string
          empresa_id: string
          equipe_id?: string | null
          estado_uf?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string | null
          mensagem: string
          msg_expurgado_em?: string | null
          msg_expurgar_em?: string | null
          msg_tem_cpf?: boolean
          nao_concluido_em?: string | null
          nome_cliente?: string | null
          responsavel_id?: string | null
          setor_id?: string | null
          solicitante_id: string
          status?: string
          whatsapp: string
        }
        Update: {
          atualizado_em?: string
          categoria?: string
          codigo_cliente?: string
          criado_em?: string
          empresa_id?: string
          equipe_id?: string | null
          estado_uf?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string | null
          mensagem?: string
          msg_expurgado_em?: string | null
          msg_expurgar_em?: string | null
          msg_tem_cpf?: boolean
          nao_concluido_em?: string | null
          nome_cliente?: string | null
          responsavel_id?: string | null
          setor_id?: string | null
          solicitante_id?: string
          status?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_whatsapp_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes_whatsapp_eventos: {
        Row: {
          autor_id: string | null
          criado_em: string
          empresa_id: string
          id: string
          responsavel_anterior: string | null
          responsavel_novo: string | null
          solicitacao_id: string
          status_anterior: string | null
          status_novo: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          criado_em?: string
          empresa_id: string
          id?: string
          responsavel_anterior?: string | null
          responsavel_novo?: string | null
          solicitacao_id: string
          status_anterior?: string | null
          status_novo: string
          tipo?: string
        }
        Update: {
          autor_id?: string | null
          criado_em?: string
          empresa_id?: string
          id?: string
          responsavel_anterior?: string | null
          responsavel_novo?: string | null
          solicitacao_id?: string
          status_anterior?: string | null
          status_novo?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_whatsapp_eventos_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_eventos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_eventos_responsavel_anterior_fkey"
            columns: ["responsavel_anterior"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_eventos_responsavel_novo_fkey"
            columns: ["responsavel_novo"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_eventos_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes_whatsapp"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes_whatsapp_leitura: {
        Row: {
          atualizado_em: string
          empresa_id: string
          lido_ate: string
          solicitacao_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          empresa_id: string
          lido_ate?: string
          solicitacao_id: string
          usuario_id: string
        }
        Update: {
          atualizado_em?: string
          empresa_id?: string
          lido_ate?: string
          solicitacao_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_whatsapp_leitura_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_leitura_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes_whatsapp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_leitura_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes_whatsapp_mensagens: {
        Row: {
          autor_id: string
          conteudo: string
          criado_em: string
          empresa_id: string
          expurgado_em: string | null
          expurgar_em: string | null
          id: string
          lida_em: string | null
          solicitacao_id: string
          tem_cpf: boolean
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          conteudo: string
          criado_em?: string
          empresa_id: string
          expurgado_em?: string | null
          expurgar_em?: string | null
          id?: string
          lida_em?: string | null
          solicitacao_id: string
          tem_cpf?: boolean
        }
        Update: {
          autor_id?: string
          conteudo?: string
          criado_em?: string
          empresa_id?: string
          expurgado_em?: string | null
          expurgar_em?: string | null
          id?: string
          lida_em?: string | null
          solicitacao_id?: string
          tem_cpf?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_whatsapp_mensagens_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_mensagens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_whatsapp_mensagens_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes_whatsapp"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          cor: string
          criado_em: string
          empresa_id: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          cor?: string
          criado_em?: string
          empresa_id: string
          id?: string
          nome: string
        }
        Update: {
          cor?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "tags_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      termos_uso: {
        Row: {
          ativo: boolean
          conteudo: string
          criado_em: string
          empresa_id: string
          id: string
          titulo: string
          versao: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conteudo: string
          criado_em?: string
          empresa_id: string
          id?: string
          titulo: string
          versao: string
        }
        Update: {
          ativo?: boolean
          conteudo?: string
          criado_em?: string
          empresa_id?: string
          id?: string
          titulo?: string
          versao?: string
        }
        Relationships: [
          {
            foreignKeyName: "termos_uso_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          aberto_por: string
          aberto_por_nome: string | null
          assunto: string
          atualizado_em: string
          campos: NonNullable<Json>
          categoria: string
          criado_em: string
          descricao: string | null
          empresa_id: string
          fechado_em: string | null
          id: string
          numero: number
          prioridade: string
          responsavel_id: string | null
          responsavel_nome: string | null
          setor_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          aberto_por: string
          aberto_por_nome?: string | null
          assunto: string
          atualizado_em?: string
          campos?: NonNullable<Json>
          categoria: string
          criado_em?: string
          descricao?: string | null
          empresa_id: string
          fechado_em?: string | null
          id?: string
          numero?: number
          prioridade?: string
          responsavel_id?: string | null
          responsavel_nome?: string | null
          setor_id?: string | null
          status?: string
        }
        Update: {
          aberto_por?: string
          aberto_por_nome?: string | null
          assunto?: string
          atualizado_em?: string
          campos?: NonNullable<Json>
          categoria?: string
          criado_em?: string
          descricao?: string | null
          empresa_id?: string
          fechado_em?: string | null
          id?: string
          numero?: number
          prioridade?: string
          responsavel_id?: string | null
          responsavel_nome?: string | null
          setor_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_aberto_por_fkey"
            columns: ["aberto_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets_atendentes: {
        Row: {
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          id?: string
          perfil_id: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          id?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_atendentes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_atendentes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets_config: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          liberado_para_lideranca: boolean
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          liberado_para_lideranca?: boolean
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          liberado_para_lideranca?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tickets_config_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: true
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets_eventos: {
        Row: {
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          de: string | null
          id: string
          para: string | null
          ticket_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          de?: string | null
          id?: string
          para?: string | null
          ticket_id: string
          tipo: string
        }
        Update: {
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          de?: string | null
          id?: string
          para?: string | null
          ticket_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_eventos_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets_mensagens: {
        Row: {
          anexos: NonNullable<Json>
          autor_foto: string | null
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          do_pedido: boolean
          id: string
          texto: string | null
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          anexos?: NonNullable<Json>
          autor_foto?: string | null
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          do_pedido?: boolean
          id?: string
          texto?: string | null
          ticket_id: string
        }
        Update: {
          anexos?: NonNullable<Json>
          autor_foto?: string | null
          autor_id?: string | null
          autor_nome?: string | null
          criado_em?: string
          do_pedido?: boolean
          id?: string
          texto?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_mensagens_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_mensagens_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets_participantes: {
        Row: {
          adicionado_por: string | null
          criado_em: string
          perfil_id: string
          perfil_nome: string | null
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          adicionado_por?: string | null
          criado_em?: string
          perfil_id: string
          perfil_nome?: string | null
          ticket_id: string
        }
        Update: {
          adicionado_por?: string | null
          criado_em?: string
          perfil_id?: string
          perfil_nome?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_participantes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_participantes_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      transferencia_pedido_itens: {
        Row: {
          decidido_em: string | null
          decidido_por_id: string | null
          decidido_por_nome: string | null
          erro: string | null
          id: string
          levou_acordos: boolean | null
          motivo_recusa: string | null
          pedido_id: string
          perfil_cargo: string | null
          perfil_id: string | null
          perfil_nome: string
          reservado_em: string | null
          reservado_por: string | null
          status: string
          transferencia_id: string | null
        }
        ComputedFields: never
        Insert: {
          decidido_em?: string | null
          decidido_por_id?: string | null
          decidido_por_nome?: string | null
          erro?: string | null
          id?: string
          levou_acordos?: boolean | null
          motivo_recusa?: string | null
          pedido_id: string
          perfil_cargo?: string | null
          perfil_id?: string | null
          perfil_nome: string
          reservado_em?: string | null
          reservado_por?: string | null
          status?: string
          transferencia_id?: string | null
        }
        Update: {
          decidido_em?: string | null
          decidido_por_id?: string | null
          decidido_por_nome?: string | null
          erro?: string | null
          id?: string
          levou_acordos?: boolean | null
          motivo_recusa?: string | null
          pedido_id?: string
          perfil_cargo?: string | null
          perfil_id?: string | null
          perfil_nome?: string
          reservado_em?: string | null
          reservado_por?: string | null
          status?: string
          transferencia_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transferencia_pedido_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "transferencia_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencia_pedido_itens_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencia_pedido_itens_transferencia_id_fkey"
            columns: ["transferencia_id"]
            isOneToOne: false
            referencedRelation: "perfis_transferencias"
            referencedColumns: ["id"]
          },
        ]
      }
      transferencia_pedidos: {
        Row: {
          concluido_em: string | null
          criado_em: string
          destino_setor_id: string | null
          direcao: string
          empresa_id: string
          id: string
          levar_acordos: boolean
          motivo: string | null
          origem_setor_id: string | null
          solicitante_cargo: string | null
          solicitante_id: string | null
          solicitante_nome: string
          solicitante_setor_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          concluido_em?: string | null
          criado_em?: string
          destino_setor_id?: string | null
          direcao: string
          empresa_id: string
          id?: string
          levar_acordos?: boolean
          motivo?: string | null
          origem_setor_id?: string | null
          solicitante_cargo?: string | null
          solicitante_id?: string | null
          solicitante_nome: string
          solicitante_setor_id?: string | null
          status?: string
        }
        Update: {
          concluido_em?: string | null
          criado_em?: string
          destino_setor_id?: string | null
          direcao?: string
          empresa_id?: string
          id?: string
          levar_acordos?: boolean
          motivo?: string | null
          origem_setor_id?: string | null
          solicitante_cargo?: string | null
          solicitante_id?: string | null
          solicitante_nome?: string
          solicitante_setor_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "transferencia_pedidos_destino_setor_id_fkey"
            columns: ["destino_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencia_pedidos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencia_pedidos_origem_setor_id_fkey"
            columns: ["origem_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencia_pedidos_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencia_pedidos_solicitante_setor_id_fkey"
            columns: ["solicitante_setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_alertas: {
        Row: {
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          duracao_s: number
          empresa_id: string
          id: string
          mensagem: string | null
          midia_url: string | null
          setor_id: string
          som_url: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          duracao_s?: number
          empresa_id: string
          id?: string
          mensagem?: string | null
          midia_url?: string | null
          setor_id: string
          som_url?: string | null
          titulo: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          duracao_s?: number
          empresa_id?: string
          id?: string
          mensagem?: string | null
          midia_url?: string | null
          setor_id?: string
          som_url?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "tv_alertas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_alertas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_cenas: {
        Row: {
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          duracao_s: number
          emergencia: boolean
          empresa_id: string
          id: string
          na_rotacao: boolean
          nome: string
          ordem: number
          setor_id: string
          transicao: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          duracao_s?: number
          emergencia?: boolean
          empresa_id: string
          id?: string
          na_rotacao?: boolean
          nome: string
          ordem?: number
          setor_id: string
          transicao?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          duracao_s?: number
          emergencia?: boolean
          empresa_id?: string
          id?: string
          na_rotacao?: boolean
          nome?: string
          ordem?: number
          setor_id?: string
          transicao?: string
        }
        Relationships: [
          {
            foreignKeyName: "tv_cenas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_cenas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_cenas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_conexao_tentativas: {
        Row: {
          em: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          em?: string
          usuario_id: string
        }
        Update: {
          em?: string
          usuario_id?: string
        }
        Relationships: []
      }
      tv_conexoes: {
        Row: {
          codigo: string | null
          codigo_expira_em: string | null
          conectada_em: string | null
          conectada_por: string | null
          criado_em: string
          id: string
          nome: string | null
          painel_id: string | null
          saiu_em: string | null
          segredo_hash: string
          ultimo_sinal: string | null
          versao_exibida: string | null
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          codigo_expira_em?: string | null
          conectada_em?: string | null
          conectada_por?: string | null
          criado_em?: string
          id?: string
          nome?: string | null
          painel_id?: string | null
          saiu_em?: string | null
          segredo_hash: string
          ultimo_sinal?: string | null
          versao_exibida?: string | null
        }
        Update: {
          codigo?: string | null
          codigo_expira_em?: string | null
          conectada_em?: string | null
          conectada_por?: string | null
          criado_em?: string
          id?: string
          nome?: string | null
          painel_id?: string | null
          saiu_em?: string | null
          segredo_hash?: string
          ultimo_sinal?: string | null
          versao_exibida?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tv_conexoes_painel_id_fkey"
            columns: ["painel_id"]
            isOneToOne: false
            referencedRelation: "tv_paineis"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_estado: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          cena_id: string | null
          tela_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          cena_id?: string | null
          tela_id: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          cena_id?: string | null
          tela_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tv_estado_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_estado_cena_id_fkey"
            columns: ["cena_id"]
            isOneToOne: false
            referencedRelation: "tv_cenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_estado_tela_id_fkey"
            columns: ["tela_id"]
            isOneToOne: true
            referencedRelation: "tv_telas"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_fontes: {
        Row: {
          camada: number
          cena_id: string
          config: NonNullable<Json>
          criado_em: string
          escala: number
          id: string
          largura: number
          mudo: boolean
          tipo: string
          visivel: boolean
          volume: number
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          camada?: number
          cena_id: string
          config?: NonNullable<Json>
          criado_em?: string
          escala?: number
          id?: string
          largura?: number
          mudo?: boolean
          tipo: string
          visivel?: boolean
          volume?: number
          x?: number
          y?: number
        }
        Update: {
          camada?: number
          cena_id?: string
          config?: NonNullable<Json>
          criado_em?: string
          escala?: number
          id?: string
          largura?: number
          mudo?: boolean
          tipo?: string
          visivel?: boolean
          volume?: number
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "tv_fontes_cena_id_fkey"
            columns: ["cena_id"]
            isOneToOne: false
            referencedRelation: "tv_cenas"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_numeros_cache: {
        Row: {
          calculado_em: string
          chave: string
          dados: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          calculado_em?: string
          chave: string
          dados: NonNullable<Json>
        }
        Update: {
          calculado_em?: string
          chave?: string
          dados?: NonNullable<Json>
        }
        Relationships: []
      }
      tv_paineis: {
        Row: {
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          equipe_id: string | null
          id: string
          nome: string
          segundos_por_tela: number
          setor_id: string
          tela_fixa: string | null
          telas: NonNullable<Json>
          tema: string
          unidade: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          equipe_id?: string | null
          id?: string
          nome: string
          segundos_por_tela?: number
          setor_id: string
          tela_fixa?: string | null
          telas?: NonNullable<Json>
          tema?: string
          unidade?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          equipe_id?: string | null
          id?: string
          nome?: string
          segundos_por_tela?: number
          setor_id?: string
          tela_fixa?: string | null
          telas?: NonNullable<Json>
          tema?: string
          unidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "tv_paineis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_paineis_equipe_id_fkey"
            columns: ["equipe_id"]
            isOneToOne: false
            referencedRelation: "equipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_paineis_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_paineis_mes: {
        Row: {
          congelado_em: string
          empresa_id: string
          equipe_id: string | null
          mes: string
          nome: string
          numeros: Json | null
          painel_atualizado_em: string | null
          painel_id: string
          segundos_por_tela: number | null
          setor_id: string | null
          tela_fixa: string | null
          telas: NonNullable<Json>
          tema: string | null
          unidade: string | null
        }
        ComputedFields: never
        Insert: {
          congelado_em?: string
          empresa_id: string
          equipe_id?: string | null
          mes: string
          nome: string
          numeros?: Json | null
          painel_atualizado_em?: string | null
          painel_id: string
          segundos_por_tela?: number | null
          setor_id?: string | null
          tela_fixa?: string | null
          telas?: NonNullable<Json>
          tema?: string | null
          unidade?: string | null
        }
        Update: {
          congelado_em?: string
          empresa_id?: string
          equipe_id?: string | null
          mes?: string
          nome?: string
          numeros?: Json | null
          painel_atualizado_em?: string | null
          painel_id?: string
          segundos_por_tela?: number | null
          setor_id?: string | null
          tela_fixa?: string | null
          telas?: NonNullable<Json>
          tema?: string | null
          unidade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tv_paineis_mes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_sorteios: {
        Row: {
          config: NonNullable<Json>
          criado_em: string
          criado_por: string | null
          empresa_id: string
          estado: string
          girado_em: string | null
          girado_por: string | null
          girado_por_nome: string | null
          id: string
          participantes: NonNullable<Json>
          resultado: NonNullable<Json>
          setor_id: string
          tipo: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          estado?: string
          girado_em?: string | null
          girado_por?: string | null
          girado_por_nome?: string | null
          id?: string
          participantes?: NonNullable<Json>
          resultado?: NonNullable<Json>
          setor_id: string
          tipo: string
          titulo: string
        }
        Update: {
          config?: NonNullable<Json>
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          estado?: string
          girado_em?: string | null
          girado_por?: string | null
          girado_por_nome?: string | null
          id?: string
          participantes?: NonNullable<Json>
          resultado?: NonNullable<Json>
          setor_id?: string
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "tv_sorteios_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_sorteios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_sorteios_girado_por_fkey"
            columns: ["girado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_sorteios_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      tv_telas: {
        Row: {
          ativa: boolean
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          nome: string
          rotacao_ativa: boolean
          setor_id: string
          slug: string
          ultimo_sinal: string | null
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          id?: string
          nome: string
          rotacao_ativa?: boolean
          setor_id: string
          slug: string
          ultimo_sinal?: string | null
        }
        Update: {
          ativa?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          rotacao_ativa?: boolean
          setor_id?: string
          slug?: string
          ultimo_sinal?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tv_telas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_telas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tv_telas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      uso_atencao_ignorados: {
        Row: {
          comentario: string
          empresa_id: string
          id: string
          ignorado_em: string
          ignorado_por: string | null
          operador_id: string
        }
        ComputedFields: never
        Insert: {
          comentario: string
          empresa_id: string
          id?: string
          ignorado_em?: string
          ignorado_por?: string | null
          operador_id: string
        }
        Update: {
          comentario?: string
          empresa_id?: string
          id?: string
          ignorado_em?: string
          ignorado_por?: string | null
          operador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uso_atencao_ignorados_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uso_atencao_ignorados_ignorado_por_fkey"
            columns: ["ignorado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uso_atencao_ignorados_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      uso_sessoes: {
        Row: {
          cargo: string | null
          dia: string
          empresa_id: string
          entradas: number
          primeiro_em: string
          ultimo_em: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          dia: string
          empresa_id: string
          entradas?: number
          primeiro_em?: string
          ultimo_em?: string
          usuario_id: string
        }
        Update: {
          cargo?: string | null
          dia?: string
          empresa_id?: string
          entradas?: number
          primeiro_em?: string
          ultimo_em?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uso_sessoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uso_sessoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      uso_telas: {
        Row: {
          aberturas: number
          cargo: string | null
          dia: string
          empresa_id: string
          primeiro_em: string
          segundos: number
          tela: string
          ultimo_em: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          aberturas?: number
          cargo?: string | null
          dia: string
          empresa_id: string
          primeiro_em?: string
          segundos?: number
          tela: string
          ultimo_em?: string
          usuario_id: string
        }
        Update: {
          aberturas?: number
          cargo?: string | null
          dia?: string
          empresa_id?: string
          primeiro_em?: string
          segundos?: number
          tela?: string
          ultimo_em?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uso_telas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uso_telas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas: {
        Row: {
          atualizado_em: string
          cliente: string | null
          confirmado_em: string | null
          confirmado_por: string | null
          conta_na_meta: boolean | null
          contrato_assinado: boolean
          criado_em: string
          criado_por: string | null
          data_confirmacao: string | null
          data_venda: string
          empresa_id: string
          equipe_id: string | null
          fora_do_relatorio_em: string | null
          forma_pagamento: string | null
          id: string
          lote_id: string | null
          motivo: string | null
          nr_documento: string
          operador_id: string
          origem: string
          sem_relatorio_desde: string | null
          setor_id: string | null
          situacao: string
          uf: string | null
          valor_entrada: number | null
          valor_na_meta: number | null
          valor_recebido: number
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cliente?: string | null
          confirmado_em?: string | null
          confirmado_por?: string | null
          conta_na_meta?: never
          contrato_assinado?: boolean
          criado_em?: string
          criado_por?: string | null
          data_confirmacao?: string | null
          data_venda: string
          empresa_id: string
          equipe_id?: string | null
          fora_do_relatorio_em?: string | null
          forma_pagamento?: string | null
          id?: string
          lote_id?: string | null
          motivo?: string | null
          nr_documento: string
          operador_id: string
          origem?: string
          sem_relatorio_desde?: string | null
          setor_id?: string | null
          situacao?: string
          uf?: string | null
          valor_entrada?: number | null
          valor_na_meta?: never
          valor_recebido?: number
          valor_total: number
        }
        Update: {
          atualizado_em?: string
          cliente?: string | null
          confirmado_em?: string | null
          confirmado_por?: string | null
          conta_na_meta?: never
          contrato_assinado?: boolean
          criado_em?: string
          criado_por?: string | null
          data_confirmacao?: string | null
          data_venda?: string
          empresa_id?: string
          equipe_id?: string | null
          fora_do_relatorio_em?: string | null
          forma_pagamento?: string | null
          id?: string
          lote_id?: string | null
          motivo?: string | null
          nr_documento?: string
          operador_id?: string
          origem?: string
          sem_relatorio_desde?: string | null
          setor_id?: string | null
          situacao?: string
          uf?: string | null
          valor_entrada?: number | null
          valor_na_meta?: never
          valor_recebido?: number
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendas_confirmado_por_fkey"
            columns: ["confirmado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "vendas_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_calendario_mes: {
        Row: {
          ano: number
          atualizado_em: string
          atualizado_por: string | null
          empresa_id: string
          feriados: string[]
          mes: number
          sabado_util: boolean
        }
        ComputedFields: never
        Insert: {
          ano: number
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id: string
          feriados?: string[]
          mes: number
          sabado_util?: boolean
        }
        Update: {
          ano?: number
          atualizado_em?: string
          atualizado_por?: string | null
          empresa_id?: string
          feriados?: string[]
          mes?: number
          sabado_util?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "vendas_calendario_mes_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_calendario_mes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_eventos: {
        Row: {
          assinado_antes: boolean | null
          assinado_depois: boolean | null
          autor_id: string | null
          criado_em: string
          empresa_id: string
          id: string
          motivo: string | null
          origem: string | null
          situacao_antes: string | null
          situacao_depois: string | null
          tipo: string
          valor_antes: number | null
          valor_depois: number | null
          venda_id: string
        }
        ComputedFields: never
        Insert: {
          assinado_antes?: boolean | null
          assinado_depois?: boolean | null
          autor_id?: string | null
          criado_em?: string
          empresa_id: string
          id?: string
          motivo?: string | null
          origem?: string | null
          situacao_antes?: string | null
          situacao_depois?: string | null
          tipo: string
          valor_antes?: number | null
          valor_depois?: number | null
          venda_id: string
        }
        Update: {
          assinado_antes?: boolean | null
          assinado_depois?: boolean | null
          autor_id?: string | null
          criado_em?: string
          empresa_id?: string
          id?: string
          motivo?: string | null
          origem?: string | null
          situacao_antes?: string | null
          situacao_depois?: string | null
          tipo?: string
          valor_antes?: number | null
          valor_depois?: number | null
          venda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendas_eventos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_eventos_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_franquias: {
        Row: {
          atualizado_em: string
          codigo: string
          criado_em: string
          empresa_id: string
          estado: string
          id: string
          nome: string
          observacao: string | null
          primeira_aparicao: string
          setor_id: string | null
          ultima_aparicao: string
          vinculado_em: string | null
          vinculado_por_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          codigo: string
          criado_em?: string
          empresa_id: string
          estado?: string
          id?: string
          nome?: string
          observacao?: string | null
          primeira_aparicao: string
          setor_id?: string | null
          ultima_aparicao: string
          vinculado_em?: string | null
          vinculado_por_id?: string | null
        }
        Update: {
          atualizado_em?: string
          codigo?: string
          criado_em?: string
          empresa_id?: string
          estado?: string
          id?: string
          nome?: string
          observacao?: string | null
          primeira_aparicao?: string
          setor_id?: string | null
          ultima_aparicao?: string
          vinculado_em?: string | null
          vinculado_por_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendas_franquias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_franquias_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_franquias_vinculado_por_id_fkey"
            columns: ["vinculado_por_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_ia_tipos: {
        Row: {
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          empresa_id: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendas_ia_tipos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_ia_tipos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_ia_vinculos: {
        Row: {
          ate: string | null
          criado_em: string
          criado_por: string | null
          desde: string
          empresa_id: string
          ia_id: string
          id: string
          operador_id: string
        }
        ComputedFields: never
        Insert: {
          ate?: string | null
          criado_em?: string
          criado_por?: string | null
          desde: string
          empresa_id: string
          ia_id: string
          id?: string
          operador_id: string
        }
        Update: {
          ate?: string | null
          criado_em?: string
          criado_por?: string | null
          desde?: string
          empresa_id?: string
          ia_id?: string
          id?: string
          operador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendas_ia_vinculos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_ia_vinculos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_ia_vinculos_ia_id_fkey"
            columns: ["ia_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_ia_vinculos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_ia_vinculos_historico: {
        Row: {
          antes: NonNullable<Json>
          autor_id: string | null
          criado_em: string
          depois: NonNullable<Json>
          desde: string
          empresa_id: string
          ia_id: string
          id: number
          operador_id: string | null
        }
        ComputedFields: never
        Insert: {
          antes: NonNullable<Json>
          autor_id?: string | null
          criado_em?: string
          depois: NonNullable<Json>
          desde: string
          empresa_id: string
          ia_id: string
          id?: number
          operador_id?: string | null
        }
        Update: {
          antes?: NonNullable<Json>
          autor_id?: string | null
          criado_em?: string
          depois?: NonNullable<Json>
          desde?: string
          empresa_id?: string
          ia_id?: string
          id?: number
          operador_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendas_ia_vinculos_historico_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_ia_vinculos_historico_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_ia_vinculos_historico_ia_id_fkey"
            columns: ["ia_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_ia_vinculos_historico_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_lotes: {
        Row: {
          arquivo_hash: string | null
          arquivo_nome: string | null
          descartadas: number
          duplicados: number
          empresa_id: string
          estado: string
          faturamento_na_regua: number
          id: string
          importado_em: string
          importado_por: string | null
          linhas_aceitas: number
          linhas_arquivo: number
          mes: string
          observacao: string | null
          origem: string
          promovido_em: string | null
          quantidade_na_regua: number
        }
        ComputedFields: never
        Insert: {
          arquivo_hash?: string | null
          arquivo_nome?: string | null
          descartadas?: number
          duplicados?: number
          empresa_id: string
          estado?: string
          faturamento_na_regua?: number
          id?: string
          importado_em?: string
          importado_por?: string | null
          linhas_aceitas?: number
          linhas_arquivo?: number
          mes: string
          observacao?: string | null
          origem: string
          promovido_em?: string | null
          quantidade_na_regua?: number
        }
        Update: {
          arquivo_hash?: string | null
          arquivo_nome?: string | null
          descartadas?: number
          duplicados?: number
          empresa_id?: string
          estado?: string
          faturamento_na_regua?: number
          id?: string
          importado_em?: string
          importado_por?: string | null
          linhas_aceitas?: number
          linhas_arquivo?: number
          mes?: string
          observacao?: string | null
          origem?: string
          promovido_em?: string | null
          quantidade_na_regua?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendas_lotes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_lotes_importado_por_fkey"
            columns: ["importado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_relatorio: {
        Row: {
          categoria: string | null
          cliente: string | null
          codigo_franquia: string | null
          codigo_venda: string | null
          conta_na_meta: boolean | null
          contrato_assinado: boolean
          data_cancelamento: string | null
          data_confirmacao: string | null
          data_devolucao: string | null
          data_venda: string
          empresa_id: string
          franquia: string | null
          id: string
          linha_num: number | null
          login_vendedor: string | null
          lote_id: string
          motivo: string | null
          nome_vendedor: string | null
          nr_documento: string
          produto: string | null
          qtde_parcela: number | null
          score_classe: string | null
          setor_cancelamento: string | null
          situacao: string
          spc_serasa: string | null
          tipo_documento: string | null
          tipo_produto: string | null
          tipo_recebimento: string | null
          tipo_venda: string | null
          uf: string | null
          valor_entrada: number | null
          valor_na_meta: number | null
          valor_parcela: number | null
          valor_recebido: number
          valor_total: number
          veio_de_lead: boolean
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          cliente?: string | null
          codigo_franquia?: string | null
          codigo_venda?: string | null
          conta_na_meta?: never
          contrato_assinado?: boolean
          data_cancelamento?: string | null
          data_confirmacao?: string | null
          data_devolucao?: string | null
          data_venda: string
          empresa_id: string
          franquia?: string | null
          id?: string
          linha_num?: number | null
          login_vendedor?: string | null
          lote_id: string
          motivo?: string | null
          nome_vendedor?: string | null
          nr_documento: string
          produto?: string | null
          qtde_parcela?: number | null
          score_classe?: string | null
          setor_cancelamento?: string | null
          situacao: string
          spc_serasa?: string | null
          tipo_documento?: string | null
          tipo_produto?: string | null
          tipo_recebimento?: string | null
          tipo_venda?: string | null
          uf?: string | null
          valor_entrada?: number | null
          valor_na_meta?: never
          valor_parcela?: number | null
          valor_recebido?: number
          valor_total: number
          veio_de_lead?: boolean
        }
        Update: {
          categoria?: string | null
          cliente?: string | null
          codigo_franquia?: string | null
          codigo_venda?: string | null
          conta_na_meta?: never
          contrato_assinado?: boolean
          data_cancelamento?: string | null
          data_confirmacao?: string | null
          data_devolucao?: string | null
          data_venda?: string
          empresa_id?: string
          franquia?: string | null
          id?: string
          linha_num?: number | null
          login_vendedor?: string | null
          lote_id?: string
          motivo?: string | null
          nome_vendedor?: string | null
          nr_documento?: string
          produto?: string | null
          qtde_parcela?: number | null
          score_classe?: string | null
          setor_cancelamento?: string | null
          situacao?: string
          spc_serasa?: string | null
          tipo_documento?: string | null
          tipo_produto?: string | null
          tipo_recebimento?: string | null
          tipo_venda?: string | null
          uf?: string | null
          valor_entrada?: number | null
          valor_na_meta?: never
          valor_parcela?: number | null
          valor_recebido?: number
          valor_total?: number
          veio_de_lead?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "vendas_relatorio_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_relatorio_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "vendas_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      vi_tema_escolhas: {
        Row: {
          atualizado_em: string
          escolha: string
          perfil_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          escolha: string
          perfil_id: string
        }
        Update: {
          atualizado_em?: string
          escolha?: string
          perfil_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vi_tema_escolhas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      votacao_lideranca: {
        Row: {
          aberta_em: string | null
          aberta_por: string | null
          atualizada_em: string
          cancelada_em: string | null
          cancelada_por: string | null
          cargos: string[]
          cargos_eleitores: string[]
          cedula_por_eleitor: Json | null
          copiada_de: string | null
          criada_em: string
          criada_por: string | null
          eleitores: string[] | null
          encerrada_em: string | null
          encerrada_por: string | null
          equipe_ids: string[]
          estado: string
          guardada_em: string | null
          guardada_por: string | null
          id: string
          liberada_em: string | null
          liberada_por: string | null
          participantes: string[]
          perguntas: NonNullable<Json>
          produto: string
          setor_ids: string[]
          tipo: string
          titulo: string
          um_por_candidato: boolean
          um_titulo: boolean
        }
        ComputedFields: never
        Insert: {
          aberta_em?: string | null
          aberta_por?: string | null
          atualizada_em?: string
          cancelada_em?: string | null
          cancelada_por?: string | null
          cargos?: string[]
          cargos_eleitores?: string[]
          cedula_por_eleitor?: Json | null
          copiada_de?: string | null
          criada_em?: string
          criada_por?: string | null
          eleitores?: string[] | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          equipe_ids?: string[]
          estado?: string
          guardada_em?: string | null
          guardada_por?: string | null
          id?: string
          liberada_em?: string | null
          liberada_por?: string | null
          participantes: string[]
          perguntas: NonNullable<Json>
          produto: string
          setor_ids?: string[]
          tipo?: string
          titulo: string
          um_por_candidato?: boolean
          um_titulo?: boolean
        }
        Update: {
          aberta_em?: string | null
          aberta_por?: string | null
          atualizada_em?: string
          cancelada_em?: string | null
          cancelada_por?: string | null
          cargos?: string[]
          cargos_eleitores?: string[]
          cedula_por_eleitor?: Json | null
          copiada_de?: string | null
          criada_em?: string
          criada_por?: string | null
          eleitores?: string[] | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          equipe_ids?: string[]
          estado?: string
          guardada_em?: string | null
          guardada_por?: string | null
          id?: string
          liberada_em?: string | null
          liberada_por?: string | null
          participantes?: string[]
          perguntas?: NonNullable<Json>
          produto?: string
          setor_ids?: string[]
          tipo?: string
          titulo?: string
          um_por_candidato?: boolean
          um_titulo?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "votacao_lideranca_copiada_de_fkey"
            columns: ["copiada_de"]
            isOneToOne: false
            referencedRelation: "votacao_lideranca"
            referencedColumns: ["id"]
          },
        ]
      }
      votacao_lideranca_desempates: {
        Row: {
          decidido_em: string
          decidido_por: string | null
          empatados: string[]
          escolhido_id: string
          motivo: string | null
          pergunta_id: string
          votacao_id: string
        }
        ComputedFields: never
        Insert: {
          decidido_em?: string
          decidido_por?: string | null
          empatados: string[]
          escolhido_id: string
          motivo?: string | null
          pergunta_id: string
          votacao_id: string
        }
        Update: {
          decidido_em?: string
          decidido_por?: string | null
          empatados?: string[]
          escolhido_id?: string
          motivo?: string | null
          pergunta_id?: string
          votacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacao_lideranca_desempates_votacao_id_fkey"
            columns: ["votacao_id"]
            isOneToOne: false
            referencedRelation: "votacao_lideranca"
            referencedColumns: ["id"]
          },
        ]
      }
      votacao_lideranca_envios: {
        Row: {
          comecou_em: string | null
          eleitor_id: string
          enviado_em: string
          respondidas: number
          votacao_id: string
        }
        ComputedFields: never
        Insert: {
          comecou_em?: string | null
          eleitor_id: string
          enviado_em?: string
          respondidas: number
          votacao_id: string
        }
        Update: {
          comecou_em?: string | null
          eleitor_id?: string
          enviado_em?: string
          respondidas?: number
          votacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacao_lideranca_envios_votacao_id_fkey"
            columns: ["votacao_id"]
            isOneToOne: false
            referencedRelation: "votacao_lideranca"
            referencedColumns: ["id"]
          },
        ]
      }
      votacao_lideranca_eventos: {
        Row: {
          detalhe: Json | null
          em: string
          evento: string
          id: number
          por: string | null
          por_nome: string | null
          votacao_id: string
        }
        ComputedFields: never
        Insert: {
          detalhe?: Json | null
          em?: string
          evento: string
          id?: never
          por?: string | null
          por_nome?: string | null
          votacao_id: string
        }
        Update: {
          detalhe?: Json | null
          em?: string
          evento?: string
          id?: never
          por?: string | null
          por_nome?: string | null
          votacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacao_lideranca_eventos_votacao_id_fkey"
            columns: ["votacao_id"]
            isOneToOne: false
            referencedRelation: "votacao_lideranca"
            referencedColumns: ["id"]
          },
        ]
      }
      votacao_lideranca_votos: {
        Row: {
          candidato_id: string
          eleitor_id: string
          pergunta_id: string
          votacao_id: string
          votado_em: string
        }
        ComputedFields: never
        Insert: {
          candidato_id: string
          eleitor_id: string
          pergunta_id: string
          votacao_id: string
          votado_em?: string
        }
        Update: {
          candidato_id?: string
          eleitor_id?: string
          pergunta_id?: string
          votacao_id?: string
          votado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacao_lideranca_votos_votacao_id_fkey"
            columns: ["votacao_id"]
            isOneToOne: false
            referencedRelation: "votacao_lideranca"
            referencedColumns: ["id"]
          },
        ]
      }
      votacao_opcoes: {
        Row: {
          cancelada_em: string | null
          cancelada_por: string | null
          criada_em: string
          criada_por: string | null
          eleitores: string[]
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          id: string
          opcoes: NonNullable<Json>
          pergunta: string
          publico: NonNullable<Json>
          titulo: string
        }
        ComputedFields: never
        Insert: {
          cancelada_em?: string | null
          cancelada_por?: string | null
          criada_em?: string
          criada_por?: string | null
          eleitores: string[]
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          id?: string
          opcoes: NonNullable<Json>
          pergunta?: string
          publico?: NonNullable<Json>
          titulo: string
        }
        Update: {
          cancelada_em?: string | null
          cancelada_por?: string | null
          criada_em?: string
          criada_por?: string | null
          eleitores?: string[]
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          id?: string
          opcoes?: NonNullable<Json>
          pergunta?: string
          publico?: NonNullable<Json>
          titulo?: string
        }
        Relationships: []
      }
      votacao_opcoes_votos: {
        Row: {
          eleitor_id: string
          opcao_id: string
          votacao_id: string
          votado_em: string
        }
        ComputedFields: never
        Insert: {
          eleitor_id: string
          opcao_id: string
          votacao_id: string
          votado_em?: string
        }
        Update: {
          eleitor_id?: string
          opcao_id?: string
          votacao_id?: string
          votado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "votacao_opcoes_votos_votacao_id_fkey"
            columns: ["votacao_id"]
            isOneToOne: false
            referencedRelation: "votacao_opcoes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      acordos_deduplicados: {
        Row: {
          acordo_grupo_id: string | null
          atualizado_em: string | null
          criado_em: string | null
          data_cadastro: string | null
          empresa_id: string | null
          estado_uf: string | null
          id: string | null
          instituicao: string | null
          nome_cliente: string | null
          nr_cliente: string | null
          numero_parcela: number | null
          observacoes: string | null
          operador_id: string | null
          operador_vinculado_id: string | null
          par_acordo_id: string | null
          parcelas: number | null
          setor_id: string | null
          status: string | null
          tag_ids: string[] | null
          tipo: string | null
          tipo_receptivo: string | null
          tipo_vinculo: string | null
          valor: number | null
          vencimento: string | null
          vinculo_operador_id: string | null
          vinculo_operador_nome: string | null
          whatsapp: string | null
          extra_absorvido: boolean | null
        }
        ComputedFields: "extra_absorvido"
        Insert: {
          acordo_grupo_id?: string | null
          atualizado_em?: string | null
          criado_em?: string | null
          data_cadastro?: string | null
          empresa_id?: string | null
          estado_uf?: string | null
          id?: string | null
          instituicao?: string | null
          nome_cliente?: string | null
          nr_cliente?: string | null
          numero_parcela?: number | null
          observacoes?: string | null
          operador_id?: string | null
          operador_vinculado_id?: string | null
          par_acordo_id?: string | null
          parcelas?: number | null
          setor_id?: string | null
          status?: string | null
          tag_ids?: string[] | null
          tipo?: string | null
          tipo_receptivo?: string | null
          tipo_vinculo?: string | null
          valor?: number | null
          vencimento?: string | null
          vinculo_operador_id?: string | null
          vinculo_operador_nome?: string | null
          whatsapp?: string | null
        }
        Update: {
          acordo_grupo_id?: string | null
          atualizado_em?: string | null
          criado_em?: string | null
          data_cadastro?: string | null
          empresa_id?: string | null
          estado_uf?: string | null
          id?: string | null
          instituicao?: string | null
          nome_cliente?: string | null
          nr_cliente?: string | null
          numero_parcela?: number | null
          observacoes?: string | null
          operador_id?: string | null
          operador_vinculado_id?: string | null
          par_acordo_id?: string | null
          parcelas?: number | null
          setor_id?: string | null
          status?: string | null
          tag_ids?: string[] | null
          tipo?: string | null
          tipo_receptivo?: string | null
          tipo_vinculo?: string | null
          valor?: number | null
          vencimento?: string | null
          vinculo_operador_id?: string | null
          vinculo_operador_nome?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acordos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acordos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acordos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_mestre_contribuicao_analitico: {
        Row: {
          codigo: string | null
          data_pagamento: string | null
          empresa_id: string | null
          forma_detalhe: string | null
          forma_pagamento: string | null
          instituicao: string | null
          linhas_no_59: number | null
          mes: string | null
          nome_cliente: string | null
          operador_usuario: string | null
          origem_setor_id: string | null
          setor_id: string | null
          valor_recebido: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "mestre_grupos_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mestre_recebimentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_mestre_projecao_analitico: {
        Row: {
          codigo: string | null
          data_pagamento: string | null
          empresa_id: string | null
          forma_detalhe: string | null
          forma_pagamento: string | null
          instituicao: string | null
          linhas_no_59: number | null
          mes: string | null
          nome_cliente: string | null
          operador_id: string | null
          operador_usuario: string | null
          setor_id: string | null
          tipo_comissao: string | null
          valor_recebido: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "mestre_recebimentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      buscar_email_por_usuario: { Args: { p_usuario: string }; Returns: string }
      buscar_email_por_usuario_empresa: {
        Args: { p_empresa_slug?: string; p_usuario: string }
        Returns: string
      }
      extra_absorvido:
        | {
            Args: {
              a: Omit<
                Database["public"]["Tables"]["acordos"]["Row"],
                Database["public"]["Tables"]["acordos"]["ComputedFields"]
              >
            }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.extra_absorvido(a => acordos), public.extra_absorvido(a => acordos_deduplicados). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: {
              a: Omit<
                Database["public"]["Views"]["acordos_deduplicados"]["Row"],
                Database["public"]["Views"]["acordos_deduplicados"]["ComputedFields"]
              >
            }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.extra_absorvido(a => acordos), public.extra_absorvido(a => acordos_deduplicados). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      fn_abas_escopo: {
        Args: Record<PropertyKey, never>
        Returns: {
          aba: string
          chave_aba: string
        }[]
      }
      fn_abas_escopo_antes_banco_horas_20261118: {
        Args: Record<PropertyKey, never>
        Returns: {
          aba: string
          chave_aba: string
        }[]
      }
      fn_abas_escopo_antes_ias_20261002: {
        Args: Record<PropertyKey, never>
        Returns: {
          aba: string
          chave_aba: string
        }[]
      }
      fn_abobora_hoje: { Args: Record<PropertyKey, never>; Returns: string }
      fn_abobora_soltar: { Args: { p_origem: string }; Returns: number }
      fn_abobora_sortear: {
        Args: { p_desde: string; p_dia: string }
        Returns: string
      }
      fn_abobora_tick: { Args: Record<PropertyKey, never>; Returns: undefined }
      fn_acompanhamento_alcancados: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_acompanhamento_pessoas: {
        Args: { p_empresa_id: string }
        Returns: {
          ausente_ate: string
          ausente_hoje: string
          cargo: string
          equipe_id: string
          equipe_nome: string
          feedbacks: number
          ferias_ate: string
          foto_url: string
          id: string
          nome: string
          setor_id: string
          setor_nome: string
          situacao: string
          ultimo_feedback: string
        }[]
      }
      fn_acordo_agendar_proxima_parcela: {
        Args: {
          p_acordo_id: string
          p_valor: number
          p_valor_par?: number
          p_vencimento: string
        }
        Returns: Json
      }
      fn_acordo_chave_valor: {
        Args: { p_instituicao: string; p_nr_cliente: string }
        Returns: string
      }
      fn_acordo_encerrado_mes_anterior: {
        Args: {
          p_numero_parcela: number
          p_parcelas: number
          p_status: string
          p_vencimento: string
        }
        Returns: boolean
      }
      fn_acordo_par_avisar: {
        Args: {
          p_acordo_a: string
          p_acordo_b: string
          p_dados: Json
          p_empresa: string
          p_evento: string
          p_lado_a: string
          p_lado_b: string
        }
        Returns: undefined
      }
      fn_acordo_par_aviso_de_pessoa: {
        Args: { p_so_atraso: boolean }
        Returns: boolean
      }
      fn_acordo_par_candidato: { Args: { p_id: string }; Returns: string }
      fn_acordo_par_espelhar_parcela: {
        Args: { p_nova_id: string }
        Returns: Json
      }
      fn_acordo_par_mudancas: {
        Args: {
          n: Omit<
            Database["public"]["Tables"]["acordos"]["Row"],
            Database["public"]["Tables"]["acordos"]["ComputedFields"]
          >
          o: Omit<
            Database["public"]["Tables"]["acordos"]["Row"],
            Database["public"]["Tables"]["acordos"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      fn_admin_apagar_acordos_do_usuario: {
        Args: { p_empresa_id?: string; p_user_id: string }
        Returns: number
      }
      fn_admin_delete_user: {
        Args: { p_apagar_acordos?: boolean; p_user_id: string }
        Returns: Json
      }
      fn_admin_resumo_exclusao_usuario: {
        Args: { p_user_id: string }
        Returns: Json
      }
      fn_ajuste_alvo_no_meu_alcance: {
        Args: {
          p_alvo: string
          p_equipe: string
          p_operador: string
          p_setor: string
        }
        Returns: boolean
      }
      fn_ajuste_no_meu_alcance: {
        Args: { p_operador: string }
        Returns: boolean
      }
      fn_ajustes_recebimento: {
        Args: {
          p_ate?: string
          p_de?: string
          p_empresas: string[]
          p_fim: string
          p_ini: string
        }
        Returns: {
          alvo: string
          dia: string
          empresa_id: string
          equipe_id: string
          operador_id: string
          origem: string
          setor_id: string
          valor: number
          valor_ho: number
        }[]
      }
      fn_analitico_994_marcar_espelhos: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: number
      }
      fn_analitico_994_substituir: {
        Args: {
          p_empresa_id: string
          p_linhas: Json
          p_lote_id: string
          p_mes: string
          p_setor_id: string
        }
        Returns: Json
      }
      fn_analitico_acordos_do_codigo: {
        Args: { p_codigo: string; p_empresa_id: string; p_operador_id: string }
        Returns: {
          alvo_id: string
          alvo_operador_id: string
          alvo_operador_nome: string
          meu_id: string
        }[]
      }
      fn_analitico_atualizar_resumo: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: undefined
      }
      fn_analitico_avisar_no_chat: {
        Args: {
          p_dados: Json
          p_de: string
          p_empresa: string
          p_evento: string
          p_para: string
        }
        Returns: undefined
      }
      fn_analitico_campo_tabulacao: {
        Args: { p_empresa_id: string }
        Returns: string
      }
      fn_analitico_dashboard_mes: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          dia: string
          forma_detalhe: string
          forma_pagamento: string
          operador_id: string
          qtd: number
          status_tabulacao: string
          total: number
          total_ho: number
        }[]
      }
      fn_analitico_dashboard_mes_json: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_analitico_destaques_dia: {
        Args: {
          p_empresa_id: string
          p_equipe_id?: string
          p_mes: string
          p_setor_id?: string
        }
        Returns: {
          dia: string
          operador_id: string
          operador_nome: string
          operador_usuario: string
          total_pagamentos: number
          total_recebido: number
        }[]
      }
      fn_analitico_destaques_dia_por_grupo: {
        Args: {
          p_empresa_id: string
          p_equipe_id?: string
          p_mes: string
          p_setor_id?: string
        }
        Returns: {
          dia: string
          equipe_id: string
          equipe_nome: string
          grupo_id: string
          grupo_nome: string
          grupo_tipo: string
          operador_id: string
          operador_nome: string
          operador_usuario: string
          total_pagamentos: number
          total_recebido: number
        }[]
      }
      fn_analitico_fonte_do_setor: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id: string }
        Returns: string
      }
      fn_analitico_forma_do_tpdoc: {
        Args: { p_tp_doc: string }
        Returns: string
      }
      fn_analitico_mes_agregado: {
        Args: {
          p_empresa_id: string
          p_fim: string
          p_inicio: string
          p_operadores?: string[]
        }
        Returns: Json
      }
      fn_analitico_mes_linhas: {
        Args: {
          p_empresa_id: string
          p_fim: string
          p_inicio: string
          p_operadores?: string[]
        }
        Returns: Json
      }
      fn_analitico_mudancas_do_mes: {
        Args: { p_empresa_id: string; p_limite?: number; p_mes: string }
        Returns: {
          codigo: string
          com_ele_desde: string
          data_pagamento: string
          lote_id: string
          nome_cliente: string
          ocorrido_em: string
          operador_antes_id: string
          operador_antes_nome: string
          operador_depois_id: string
          operador_depois_nome: string
          valor_antes: number
          valor_depois: number
        }[]
      }
      fn_analitico_par_pelo_relatorio: {
        Args: {
          p_alvo_acordo_id: string
          p_alvo_operador_id: string
          p_codigo: string
          p_empresa_id: string
          p_mes: string
        }
        Returns: boolean
      }
      fn_analitico_pendencias: {
        Args: {
          p_empresa_id: string
          p_limite?: number
          p_mes: string
          p_setor_id?: string
        }
        Returns: {
          codigo: string
          data_pagamento: string
          forma_pagamento: string
          id: string
          importado_em: string
          no_59_em_outro_setor: boolean
          operador_nome: string
          operador_usuario: string
          promocoes_desde: number
          setor_id: string
          setor_nome: string
          severidade: string
          valor_recebido: number
        }[]
      }
      fn_analitico_pendencias_resumo: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          linhas: number
          setor_id: string
          setor_nome: string
          severidade: string
          valor: number
        }[]
      }
      fn_analitico_ranking_pessoas: {
        Args: { p_empresa_id: string; p_ids: string[] }
        Returns: {
          fora_do_ranking: boolean
          foto_url: string
          id: string
        }[]
      }
      fn_analitico_recebido_fora_do_setor: {
        Args: {
          p_empresa_id: string
          p_fim?: string
          p_inicio?: string
          p_mes: string
        }
        Returns: {
          operador_id: string
          setor_id: string
          total_ho: number
          total_pagamentos: number
          total_recebido: number
        }[]
      }
      fn_analitico_remocao_prevista: {
        Args: {
          p_chaves: string[]
          p_empresa_id: string
          p_mes: string
          p_setor_id: string
        }
        Returns: {
          dia: string
          linhas: number
          valor: number
        }[]
      }
      fn_analitico_remocoes_guardadas: {
        Args: { p_empresa_id: string; p_mes?: string }
        Returns: {
          linhas: number
          lote_id: string
          mes: string
          pode_desfazer: boolean
          removido_em: string
          restaurado_em: string
          setor_id: string
          valor: number
        }[]
      }
      fn_analitico_remover_com_snapshot: {
        Args: { p_ids: string[]; p_lote_id: string }
        Returns: number
      }
      fn_analitico_removidos_faxina: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_analitico_restaurar_remocao: {
        Args: { p_lote_id: string }
        Returns: Json
      }
      fn_analitico_resumo_por_operador: {
        Args: {
          p_empresa_id: string
          p_fim?: string
          p_inicio?: string
          p_mes: string
        }
        Returns: {
          operador_id: string
          operador_nome: string
          operador_usuario: string
          total_ho: number
          total_pagamentos: number
          total_recebido: number
        }[]
      }
      fn_analitico_setores_no_mes: {
        Args: { p_empresa_id: string; p_mes: string; p_ops: string[] }
        Returns: {
          operador_id: string
          setor_id: string
        }[]
      }
      fn_analitico_status_tabulacao: {
        Args: { p_linha_id: string }
        Returns: Json
      }
      fn_analitico_status_tabulacao_lote: {
        Args: { p_linha_ids: string[] }
        Returns: Json
      }
      fn_analitico_tabular_divergente: {
        Args: { p_linha_id: string }
        Returns: Json
      }
      fn_api_rate_limit_consumir: {
        Args: {
          p_janela_segundos: number
          p_limite: number
          p_rota: string
          p_usuario_id: string
        }
        Returns: {
          permitido: boolean
          restantes: number
          tentar_novamente_em_s: number
        }[]
      }
      fn_app_celular_painel: {
        Args: { p_empresa_id?: string }
        Returns: {
          aparelho: string
          cargo: string
          celular_desde: string
          celulares: number
          empresa_id: string
          empresa_nome: string
          instalado_em: string
          nome: string
          perfil_id: string
          setor_nome: string
          situacao: string
          ultima_abertura_em: string
        }[]
      }
      fn_app_conciliacao_diaria: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          bruto: number
          dia: number
          ho: number
          qtd: number
        }[]
      }
      fn_app_registrar_abertura: {
        Args: { p_aparelho?: string }
        Returns: undefined
      }
      fn_app_resumo_visoes: { Args: { p_mes: string }; Returns: Json }
      fn_arquivar_desligados_anteriores: {
        Args: { p_empresa_id: string }
        Returns: number
      }
      fn_arquivar_desligados_ids: {
        Args: { p_empresa_id: string }
        Returns: string[]
      }
      fn_arquivar_desligados_virada: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_arte_e_para: {
        Args: { p_perfil: string; p_setores: string[] }
        Returns: boolean
      }
      fn_artes_encerrar: { Args: { p_id: string }; Returns: undefined }
      fn_artes_lancar: {
        Args: {
          p_conteudo: Json
          p_fim?: string
          p_inicio?: string
          p_modelo: string
          p_setores?: string[]
          p_tema: string
          p_titulo: string
        }
        Returns: string
      }
      fn_artes_listar: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_artes_minhas: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_artes_vi: { Args: { p_id: string }; Returns: undefined }
      fn_ausencia_excluir: { Args: { p_id: string }; Returns: string }
      fn_ausencia_salvar: {
        Args: {
          p_empresa_id: string
          p_fim: string
          p_id: string
          p_inicio: string
          p_meio_periodo: boolean
          p_observacao: string
          p_operador_id: string
          p_tipo: string
        }
        Returns: string
      }
      fn_ausencias_espelhar_ferias: {
        Args: {
          p_antes_fim: string
          p_antes_inicio: string
          p_antes_tipo: string
          p_operador_id: string
        }
        Returns: undefined
      }
      fn_ausencias_iniciar_ferias_diario: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_autorizacao_cancelar: { Args: { p_id: string }; Returns: Json }
      fn_autorizacao_decidir: {
        Args: { p_aprovar: boolean; p_id: string; p_motivo?: string }
        Returns: Json
      }
      fn_autorizacao_decidir_nr: {
        Args: { p_aprovar: boolean; p_id: string; p_motivo?: string }
        Returns: Json
      }
      fn_autorizacao_faxina: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_autorizacao_notificar: {
        Args: { p_mensagem: string; p_pedido: string }
        Returns: number
      }
      fn_autorizacao_solicitar: {
        Args: {
          p_acordo_alvo_id?: string
          p_acordo_editado_id?: string
          p_dono_id?: string
          p_dono_nome?: string
          p_extra_atual_id?: string
          p_extra_atual_op_id?: string
          p_extra_atual_op_nome?: string
          p_modo: string
          p_nr_label: string
          p_nr_valor: string
          p_payload: Json
          p_resumo?: Json
        }
        Returns: Json
      }
      fn_banco_horas_alcanca: {
        Args: {
          p_empresa_codigo: string
          p_empresa_id: string
          p_setor_dp: string
        }
        Returns: boolean
      }
      fn_banco_horas_apagar: {
        Args: { p_empresa_id: string; p_saldo_em: string }
        Returns: number
      }
      fn_banco_horas_cargo_passa: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_banco_horas_importar: {
        Args: { p_empresa_id: string; p_setores: Json }
        Returns: Json
      }
      fn_banco_horas_liberado: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_banco_horas_mapa_salvar: {
        Args: { p_empresa_id: string; p_mapa: Json }
        Returns: number
      }
      fn_banco_horas_pode_gerenciar: {
        Args: { p_empresa_id: string }
        Returns: boolean
      }
      fn_bingo_automatico: {
        Args: { p_intervalo_s: number; p_partida: string; p_pausado: boolean }
        Returns: undefined
      }
      fn_bingo_avisar: {
        Args: { p_partida: string; p_payload: Json }
        Returns: undefined
      }
      fn_bingo_candidatos: { Args: { p_painel: string }; Returns: Json }
      fn_bingo_cartela_nova: {
        Args: Record<PropertyKey, never>
        Returns: number[]
      }
      fn_bingo_comemorar: {
        Args: { p_ganhadores: string[]; p_partida: string; p_tipo: string }
        Returns: string
      }
      fn_bingo_controla: { Args: { p_partida: string }; Returns: boolean }
      fn_bingo_controle: { Args: { p_partida: string }; Returns: Json }
      fn_bingo_convidar: {
        Args: { p_partida: string; p_pessoas: string[] }
        Returns: undefined
      }
      fn_bingo_criar: {
        Args: {
          p_auto_marcar_s: number
          p_painel: string
          p_participantes: string[]
          p_premio_bingo: string
          p_premio_quina: string
          p_som_na_tv: boolean
          p_tema: string
        }
        Returns: string
      }
      fn_bingo_dar_cartelas: {
        Args: { p_partida: string; p_pessoas: string[] }
        Returns: string[]
      }
      fn_bingo_do_painel: { Args: { p_painel: string }; Returns: Json }
      fn_bingo_encerrar: { Args: { p_partida: string }; Returns: undefined }
      fn_bingo_estado: { Args: { p_partida: string }; Returns: Json }
      fn_bingo_gritar: {
        Args: { p_marcadas: number[]; p_partida: string }
        Returns: Json
      }
      fn_bingo_incluir: {
        Args: { p_participantes: string[]; p_partida: string }
        Returns: number
      }
      fn_bingo_minha: { Args: { p_partida: string }; Returns: Json }
      fn_bingo_minhas: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_bingo_padrao: {
        Args: { p_marcadas: number[]; p_numeros: number[]; p_tipo: string }
        Returns: number[]
      }
      fn_bingo_pessoas_do_painel: {
        Args: { p_painel: string }
        Returns: {
          equipe_id: string
          equipe_nome: string
          foto: string
          id: string
          nome: string
        }[]
      }
      fn_bingo_posso_ouvir: { Args: { p_topico: string }; Returns: boolean }
      fn_bingo_resumo: { Args: { p_empresa: string }; Returns: Json }
      fn_bingo_sortear: {
        Args: { p_automatico?: boolean; p_partida: string }
        Returns: Json
      }
      fn_bingo_sortear_interno: {
        Args: { p_automatico: boolean; p_partida: string }
        Returns: Json
      }
      fn_bingo_sorteio: { Args: { p_n: number }; Returns: number }
      fn_bingo_vencer_antigas: {
        Args: { p_painel: string }
        Returns: undefined
      }
      fn_calendario_alcanca: {
        Args: { p_empresa_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_calendario_edita: {
        Args: { p_empresa_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_calendario_evento_excluir: {
        Args: { p_empresa_id: string; p_id: string }
        Returns: undefined
      }
      fn_calendario_evento_salvar: {
        Args: {
          p_destaque?: boolean
          p_detalhe?: string
          p_dias: string[]
          p_empresa_id: string
          p_id: string
          p_pessoa_id?: string
          p_setor_id: string
          p_tipo: string
          p_titulo: string
        }
        Returns: number
      }
      fn_calendario_mes: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id: string }
        Returns: Json
      }
      fn_calendario_mes_salvar: {
        Args: {
          p_empresa_id: string
          p_expediente_sabado: string
          p_expediente_semana: string
          p_frase: string
          p_mes: string
          p_setor_id: string
          p_tema: string
          p_titulo: string
        }
        Returns: undefined
      }
      fn_calendario_pessoas: {
        Args: { p_empresa_id: string; p_setor_id: string }
        Returns: {
          foto_url: string
          id: string
          nome: string
        }[]
      }
      fn_calendario_publicar: {
        Args: {
          p_empresa_id: string
          p_mes: string
          p_publicar: boolean
          p_setor_id: string
        }
        Returns: string
      }
      fn_calendario_setores: {
        Args: { p_empresa_id: string }
        Returns: {
          id: string
          nome: string
          pode_editar: boolean
        }[]
      }
      fn_campanha_facil_avaliar: {
        Args: { p_bom: boolean; p_lote: string }
        Returns: Json
      }
      fn_campanha_facil_avisar_repasse: {
        Args: { p_envios: string[] }
        Returns: number
      }
      fn_campanha_facil_disparos_faxina: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_campanha_facil_envios_criar: {
        Args: { p_lote: string; p_partes: Json; p_repasse: boolean }
        Returns: {
          envio: string
          operador: string
        }[]
      }
      fn_campanha_facil_envios_do_lote: {
        Args: { p_lote: string }
        Returns: {
          arquivo_nome: string
          ativa: boolean
          criado_em: string
          criado_por_nome: string
          enviados: number
          expira_em: string
          id: string
          lote_id: string
          nao_enviados: number
          operador_id: string
          operador_nome: string
          qtd: number
          repasse: boolean
          setor_id: string
          titulo: string
          total: number
        }[]
      }
      fn_campanha_facil_envios_faxina: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_campanha_facil_ja_recebeu: {
        Args: { p_itens: Json }
        Returns: {
          chave: string
          enviado_em: string
          mesmo_contrato: boolean
          numero: string
        }[]
      }
      fn_campanha_facil_lote_ativar: {
        Args: { p_ativa: boolean; p_lote: string }
        Returns: undefined
      }
      fn_campanha_facil_lote_criar: { Args: { p: Json }; Returns: string }
      fn_campanha_facil_lote_editar: {
        Args: {
          p_atribuicao: Json
          p_lote: string
          p_modelo: string
          p_titulo: string
          p_variaveis?: Json
        }
        Returns: undefined
      }
      fn_campanha_facil_lote_excluir: {
        Args: { p_lote: string }
        Returns: undefined
      }
      fn_campanha_facil_lote_finalizar: {
        Args: { p_lote: string }
        Returns: undefined
      }
      fn_campanha_facil_meu_modelo: { Args: { p_envio: string }; Returns: Json }
      fn_campanha_facil_minhas_participacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativa: boolean
          bom: boolean
          encerrada_em: string
          enviados: number
          lancada_em: string
          liberada_por: string
          lote_id: string
          nao_enviados: number
          setor_nome: string
          titulo: string
          total: number
        }[]
      }
      fn_campanha_facil_observar: {
        Args: { p_lote: string; p_texto: string }
        Returns: Json
      }
      fn_campanha_facil_progresso: {
        Args: { p_envios: string[] }
        Returns: {
          enviados: number
          envio_id: string
          nao_enviados: number
          total: number
        }[]
      }
      fn_campanha_facil_reescrever_minhas: {
        Args: { p_envio: string; p_modelo: string }
        Returns: number
      }
      fn_campanha_facil_registrar_disparo: {
        Args: { p_contato: string; p_numero: string }
        Returns: undefined
      }
      fn_can_access_empresa: {
        Args: { target_empresa_id: string }
        Returns: boolean
      }
      fn_cantina_agora: { Args: Record<PropertyKey, never>; Returns: string }
      fn_cantina_atende: { Args: Record<PropertyKey, never>; Returns: boolean }
      fn_cantina_cancelar: {
        Args: { p_lado: string; p_motivo?: string; p_pedido: string }
        Returns: Json
      }
      fn_cantina_cardapio: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_cantina_config_ler: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_cantina_config_salvar: { Args: { p: Json }; Returns: Json }
      fn_cantina_enviar_mensagem: {
        Args: { p_lado: string; p_pedido: string; p_texto: string }
        Returns: undefined
      }
      fn_cantina_exigir_painel: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_cantina_fazer_pedido: {
        Args: { p_hora: string; p_itens: Json; p_observacao?: string }
        Returns: Json
      }
      fn_cantina_fila: { Args: { p_dia?: string }; Returns: Json }
      fn_cantina_item_excluir: { Args: { p_id: string }; Returns: undefined }
      fn_cantina_item_json: {
        Args: {
          p_item: Omit<
            Database["public"]["Tables"]["cantina_itens"]["Row"],
            Database["public"]["Tables"]["cantina_itens"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      fn_cantina_item_salvar: { Args: { p: Json }; Returns: Json }
      fn_cantina_itens_ordenar: {
        Args: { p_ids: string[] }
        Returns: undefined
      }
      fn_cantina_lado: {
        Args: {
          p_lado: string
          p_pedido: Omit<
            Database["public"]["Tables"]["cantina_pedidos"]["Row"],
            Database["public"]["Tables"]["cantina_pedidos"]["ComputedFields"]
          >
        }
        Returns: string
      }
      fn_cantina_liberada: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_cantina_lista_limpa: {
        Args: { p: Json; p_max_itens: number; p_max_letras: number }
        Returns: string[]
      }
      fn_cantina_marcar_lido: {
        Args: { p_lado: string; p_pedido: string }
        Returns: undefined
      }
      fn_cantina_mensagens: {
        Args: { p_lado: string; p_pedido: string }
        Returns: Json
      }
      fn_cantina_meus_pedidos: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_cantina_mudar_status: {
        Args: { p_pedido: string; p_status: string }
        Returns: Json
      }
      fn_cantina_notificar: {
        Args: {
          p_mensagem: string
          p_pedido: Omit<
            Database["public"]["Tables"]["cantina_pedidos"]["Row"],
            Database["public"]["Tables"]["cantina_pedidos"]["ComputedFields"]
          >
          p_titulo: string
        }
        Returns: undefined
      }
      fn_cantina_pedido_json: {
        Args: {
          p_lado: string
          p_pedido: Omit<
            Database["public"]["Tables"]["cantina_pedidos"]["Row"],
            Database["public"]["Tables"]["cantina_pedidos"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      fn_cantina_registrar: {
        Args: { p_pedido: string; p_texto: string }
        Returns: undefined
      }
      fn_cantina_relatorio_mes: { Args: { p_mes: string }; Returns: Json }
      fn_cargo_supervisiona_setor: {
        Args: { p_cargo: string }
        Returns: boolean
      }
      fn_cf_alcanca_setor: {
        Args: { p_empresa: string; p_setor: string }
        Returns: boolean
      }
      fn_cf_avisar: {
        Args: { p_envios: string[]; p_frase: string; p_titulo: string }
        Returns: number
      }
      fn_cf_fim_do_mes: { Args: { p_agora?: string }; Returns: string }
      fn_cf_lote_completo: { Args: { p_lote: string }; Returns: boolean }
      fn_cf_mascarar_cpf: { Args: { p_texto: string }; Returns: string }
      fn_cf_pessoa_no_setor: {
        Args: { p_pessoa: string; p_setor: string }
        Returns: boolean
      }
      fn_cf_placar_do_lote: { Args: { p_lote: string }; Returns: Json }
      fn_cf_pode_liberar: { Args: { p_empresa: string }; Returns: boolean }
      fn_cf_renderizar: {
        Args: { p_modelo: string; p_vars: Json }
        Returns: string
      }
      fn_cf_sinalizar: {
        Args: { p_lote: string; p_operacao: string }
        Returns: undefined
      }
      fn_cf_tem: {
        Args: { p_chave: string; p_empresa: string }
        Returns: boolean
      }
      fn_chat_abrir: { Args: { p_alvo: string }; Returns: string }
      fn_chat_alcanca: { Args: { p_alvo: string }; Returns: boolean }
      fn_chat_avisar: {
        Args: { p_conversa: string; p_dados?: Json; p_tipo: string }
        Returns: undefined
      }
      fn_chat_contatos: {
        Args: Record<PropertyKey, never>
        Returns: {
          cargo: string
          empresa_slug: string
          equipe_id: string
          equipe_nome: string
          foto_url: string
          multiempresa: boolean
          nome: string
          perfil_id: string
          setor_id: string
          setor_nome: string
          usuario: string
        }[]
      }
      fn_chat_curtir: {
        Args: { p_curtir: boolean; p_mensagem_id: string }
        Returns: number
      }
      fn_chat_destinos_disparo: {
        Args: { p_disparo: string; p_inicio?: number; p_limite?: number }
        Returns: {
          conversa_id: string
          empresa_slug: string
          foto_url: string
          nome: string
          perfil_id: string
          usuario: string
        }[]
      }
      fn_chat_disparar: {
        Args: { p_anexos?: Json; p_destinos: string[]; p_texto: string }
        Returns: Json
      }
      fn_chat_empresas_das_conversas: {
        Args: Record<PropertyKey, never>
        Returns: {
          empresa_slug: string
          multiempresa: boolean
          perfil_id: string
        }[]
      }
      fn_chat_equipes_do_perfil: {
        Args: { p_perfil: string }
        Returns: {
          equipe_id: string
          setor_id: string
        }[]
      }
      fn_chat_grupo_adicionar: {
        Args: { p_conversa: string; p_membros: string[] }
        Returns: number
      }
      fn_chat_grupo_admin: {
        Args: { p_admin: boolean; p_conversa: string; p_membro: string }
        Returns: undefined
      }
      fn_chat_grupo_administro: {
        Args: { p_conversa: string }
        Returns: boolean
      }
      fn_chat_grupo_config: {
        Args: {
          p_conversa: string
          p_foto_url?: string
          p_nome?: string
          p_somente_lideranca?: boolean
        }
        Returns: undefined
      }
      fn_chat_grupo_criar: {
        Args: { p_foto_url?: string; p_membros: string[]; p_nome: string }
        Returns: string
      }
      fn_chat_grupo_foto_minha: {
        Args: { p_caminho: string }
        Returns: boolean
      }
      fn_chat_grupo_membros: {
        Args: { p_conversa: string }
        Returns: {
          admin: boolean
          cargo: string
          foto_url: string
          nome: string
          perfil_id: string
          usuario: string
        }[]
      }
      fn_chat_grupo_remover: {
        Args: { p_conversa: string; p_membro: string }
        Returns: undefined
      }
      fn_chat_grupo_sair: { Args: { p_conversa: string }; Returns: undefined }
      fn_chat_grupos_todos: {
        Args: Record<PropertyKey, never>
        Returns: {
          criado_em: string
          foto_url: string
          id: string
          nome: string
          participantes: number
          somente_lideranca: boolean
          sou_parte: boolean
          ultima_mensagem_em: string
        }[]
      }
      fn_chat_leio_ate: { Args: { p_conversa: string }; Returns: string }
      fn_chat_leio_conversa: { Args: { p_conversa: string }; Returns: boolean }
      fn_chat_midias: {
        Args: { p_conversa: string; p_limite?: number }
        Returns: {
          anexo: Json
          autor_id: string
          autor_nome: string
          criado_em: string
          mensagem_id: string
        }[]
      }
      fn_chat_minhas_conversas: {
        Args: Record<PropertyKey, never>
        Returns: {
          em_historico: boolean
          entrega_do_outro: string
          entrega_minha: string
          fixada: boolean
          id: string
          leitura_do_outro: string
          nao_lidas: number
          outro_empresa: string
          outro_foto: string
          outro_id: string
          outro_nome: string
          outro_perfil: string
          outro_usuario: string
          participantes: number
          sai: boolean
          somente_lideranca: boolean
          sou_admin: boolean
          tipo: string
          ultima_atividade_em: string
          ultima_mensagem_em: string
          ultimo_anexos: Json
          ultimo_autor_id: string
          ultimo_texto: string
        }[]
      }
      fn_chat_minhas_conversas_antes_adm_20260831: {
        Args: Record<PropertyKey, never>
        Returns: {
          em_historico: boolean
          entrega_do_outro: string
          entrega_minha: string
          id: string
          leitura_do_outro: string
          nao_lidas: number
          outro_empresa: string
          outro_foto: string
          outro_id: string
          outro_nome: string
          outro_usuario: string
          ultima_atividade_em: string
          ultima_mensagem_em: string
          ultimo_anexos: Json
          ultimo_autor_id: string
          ultimo_texto: string
        }[]
      }
      fn_chat_minhas_conversas_antes_grupos_20260901: {
        Args: Record<PropertyKey, never>
        Returns: {
          em_historico: boolean
          entrega_do_outro: string
          entrega_minha: string
          id: string
          leitura_do_outro: string
          nao_lidas: number
          outro_empresa: string
          outro_foto: string
          outro_id: string
          outro_nome: string
          outro_perfil: string
          outro_usuario: string
          ultima_atividade_em: string
          ultima_mensagem_em: string
          ultimo_anexos: Json
          ultimo_autor_id: string
          ultimo_texto: string
        }[]
      }
      fn_chat_monitor_conversas: {
        Args: { p_alvo: string }
        Returns: {
          id: string
          outro_foto: string
          outro_id: string
          outro_nome: string
          outro_perfil: string
          participantes: number
          tipo: string
          ultima_mensagem_em: string
          ultimo_anexos: Json
          ultimo_autor_id: string
          ultimo_texto: string
        }[]
      }
      fn_chat_monitor_recentes: {
        Args: { p_limite?: number }
        Returns: {
          conversa_id: string
          foto_url: string
          participantes: number
          quem_id: string
          quem_nome: string
          tipo: string
          titulo: string
          ultima_mensagem_em: string
          ultimo_anexos: Json
          ultimo_autor_id: string
          ultimo_autor_nome: string
          ultimo_texto: string
        }[]
      }
      fn_chat_monitoraveis: {
        Args: { p_busca?: string }
        Returns: {
          cargo: string
          empresa_slug: string
          foto_url: string
          nome: string
          perfil_id: string
          setor_nome: string
          usuario: string
        }[]
      }
      fn_chat_monitoro_conversa: {
        Args: { p_conversa: string }
        Returns: boolean
      }
      fn_chat_participantes_nomes: {
        Args: { p_conversa: string }
        Returns: {
          nome: string
          perfil_id: string
        }[]
      }
      fn_chat_perfil_contato: {
        Args: { p_alvo: string; p_conversa: string }
        Returns: {
          cargo: string
          criado_em: string
          empresa_nome: string
          equipe_nome: string
          ferias_ate: string
          foto_url: string
          grupos_em_comum: Json
          lideres: string
          nome: string
          perfil_id: string
          setor_nome: string
          situacao: string
          usuario: string
        }[]
      }
      fn_chat_pode_usar: { Args: { p_perfil?: string }; Returns: boolean }
      fn_chat_posso_escrever: { Args: { p_conversa: string }; Returns: boolean }
      fn_chat_posso_ler_anexo: { Args: { p_caminho: string }; Returns: boolean }
      fn_chat_posso_monitorar: { Args: { p_alvo: string }; Returns: boolean }
      fn_chat_quem_curtiu: {
        Args: { p_mensagem_id: string }
        Returns: {
          foto_url: string
          nome: string
          perfil_id: string
        }[]
      }
      fn_chat_setores_do_perfil: {
        Args: { p_perfil: string }
        Returns: {
          setor_id: string
        }[]
      }
      fn_chat_sou_parte: { Args: { p_conversa: string }; Returns: boolean }
      fn_chat_uma_conversa: {
        Args: { p_conversa: string }
        Returns: {
          id: string
          outro_empresa: string
          outro_foto: string
          outro_id: string
          outro_nome: string
          outro_usuario: string
          ultima_mensagem_em: string
        }[]
      }
      fn_chips_fisicos_alterar_status: {
        Args: { p_id: string; p_minutos?: number; p_status: string }
        Returns: undefined
      }
      fn_chips_fisicos_avisar: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_chips_fisicos_colegas_de_setor: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_chips_fisicos_etiquetas: {
        Args: { p_etiquetas: string[]; p_id: string }
        Returns: undefined
      }
      fn_chips_fisicos_excluir: { Args: { p_id: string }; Returns: undefined }
      fn_chips_fisicos_lembrete: {
        Args: { p_id: string; p_minutos: number; p_texto: string }
        Returns: undefined
      }
      fn_chips_fisicos_pode_cuidar: {
        Args: { p_operador_id: string }
        Returns: boolean
      }
      fn_chips_fisicos_salvar: {
        Args: {
          p_id: string
          p_numero: string
          p_observacao?: string
          p_operador_id: string
          p_operadora?: string
        }
        Returns: string
      }
      fn_cliente_conhecido: {
        Args: {
          p_empresa_id: string
          p_instituicao: string
          p_nr_cliente: string
        }
        Returns: {
          cliente_instituicao: string
          cliente_nome: string
        }[]
      }
      fn_cliente_pelo_codigo: {
        Args: {
          p_empresa_id: string
          p_instituicao: string
          p_nr_cliente: string
        }
        Returns: {
          cliente_instituicao: string
          cliente_nome: string
        }[]
      }
      fn_comemoracao_faxina: {
        Args: Record<PropertyKey, never>
        Returns: {
          comemoracoes_finalizadas: number
          midias_apagadas: number
        }[]
      }
      fn_comemoracao_finalizar: { Args: { p_id: string }; Returns: undefined }
      fn_comemoracao_gif_usado: { Args: { p_gif: Json }; Returns: undefined }
      fn_comemoracao_midia_fixar: {
        Args: { p_fixar: boolean; p_id: string }
        Returns: {
          caminho: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          expira_em: string | null
          fixada: boolean
          id: string
          inicio_s: number
          nome: string
          setor_id: string | null
          tipo: string
          trecho_s: number | null
          url: string
        }
        SetofOptions: {
          from: "*"
          to: "comemoracao_midias"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_comemoracao_pode_criar: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_comissao_bonus_excluir: {
        Args: { p_bonus_id: string }
        Returns: undefined
      }
      fn_comissao_bonus_salvar: { Args: { p_bonus: Json }; Returns: string }
      fn_comissao_confirmar_meta_setor: {
        Args: {
          p_ano: number
          p_confirmado: boolean
          p_empresa_id: string
          p_mes: number
          p_setor_id: string
        }
        Returns: undefined
      }
      fn_comissao_excluir_excecao: {
        Args: { p_config_id: string }
        Returns: undefined
      }
      fn_comissao_importar_mes_anterior: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_setor_id: string
          p_substituir?: boolean
        }
        Returns: number
      }
      fn_comissao_salvar: { Args: { p_config: Json }; Returns: string }
      fn_composicao_mes_completar_clones: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_composicao_mes_congelar: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_composicao_mes_snapshot: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: number
      }
      fn_converter_para_extra: {
        Args: {
          p_acordo_id: string
          p_instituicao: string
          p_nome_cliente: string
          p_novo_direto_op_id: string
          p_novo_direto_op_nome: string
          p_nr_cliente: string
          p_parcelas?: number
          p_tipo: string
          p_valor: number
          p_vencimento: string
          p_whatsapp?: string
        }
        Returns: undefined
      }
      fn_corrida_abrir: { Args: { p_corrida: number }; Returns: Json }
      fn_corrida_ajustar: {
        Args: {
          p_avulsos?: Json
          p_corredores: string[]
          p_corrida: number
          p_plateia: string[]
          p_premio: string
        }
        Returns: Json
      }
      fn_corrida_avisar_pessoa: {
        Args: { p_usuario: string }
        Returns: undefined
      }
      fn_corrida_avisar_sala: {
        Args: { p_corrida: number; p_evento: string; p_extra?: Json }
        Returns: undefined
      }
      fn_corrida_cavalo_livre: { Args: { p_corrida: number }; Returns: number }
      fn_corrida_contar_avulsos: { Args: { p_avulsos: Json }; Returns: number }
      fn_corrida_criar: {
        Args: {
          p_avulsos?: Json
          p_categoria?: string
          p_corredores: string[]
          p_nome: string
          p_plateia: string[]
          p_premio: string
        }
        Returns: Json
      }
      fn_corrida_divulgacao_encerrar: {
        Args: { p_divulgacao: number }
        Returns: Json
      }
      fn_corrida_divulgacao_fechar: {
        Args: { p_divulgacao: number }
        Returns: Json
      }
      fn_corrida_divulgar: {
        Args: {
          p_alvos: string[]
          p_categoria?: string
          p_dias?: number
          p_mensagem: string
          p_premio: string
          p_titulo: string
        }
        Returns: Json
      }
      fn_corrida_encerrar: {
        Args: { p_cancelar?: boolean; p_corrida: number }
        Returns: Json
      }
      fn_corrida_enquete_abrir: {
        Args: { p_votantes: string[] }
        Returns: Json
      }
      fn_corrida_enquete_avisar: {
        Args: { p_enquete: number }
        Returns: undefined
      }
      fn_corrida_enquete_fechar: {
        Args: { p_enquete: number; p_forcar?: string }
        Returns: Json
      }
      fn_corrida_enquete_json: {
        Args: { p_enquete: number; p_usuario: string }
        Returns: Json
      }
      fn_corrida_enquete_votar: {
        Args: { p_categoria: string; p_enquete: number }
        Returns: Json
      }
      fn_corrida_entrar: { Args: { p_corrida: number }; Returns: Json }
      fn_corrida_escolher: {
        Args: { p_corrida: number; p_escolha: number }
        Returns: Json
      }
      fn_corrida_exigir_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_corrida_gravar: {
        Args: { p_corrida: number; p_gravacao: Json }
        Returns: Json
      }
      fn_corrida_guerra_atacar: {
        Args: { p_cliques: number; p_corrida: number }
        Returns: Json
      }
      fn_corrida_guerra_cura: {
        Args: { p_desde: number; p_fracao: number; p_t: number }
        Returns: number
      }
      fn_corrida_guerra_estado: { Args: { p_corrida: number }; Returns: Json }
      fn_corrida_guerra_golpear: {
        Args: {
          p_acertos: number
          p_banidos?: number
          p_bolas?: number
          p_corrida: number
          p_dano: number
        }
        Returns: Json
      }
      fn_corrida_guerra_insignias: {
        Args: { p_usuario?: string }
        Returns: {
          caiu_em: string
          corrida_id: number
          dano: number
          foto: string
          nome: string
          usuario: string
        }[]
      }
      fn_corrida_guerra_json: { Args: { p_corrida: number }; Returns: Json }
      fn_corrida_guerra_ligar: {
        Args: { p_corrida: number; p_ligar: boolean }
        Returns: Json
      }
      fn_corrida_guerra_recalcular: {
        Args: { p_corrida: number; p_forcar?: boolean }
        Returns: boolean
      }
      fn_corrida_guerra_ritmo: {
        Args: { p_fracao: number; p_t: number }
        Returns: number
      }
      fn_corrida_iniciar: { Args: { p_corrida: number }; Returns: Json }
      fn_corrida_json: { Args: { p_id: number }; Returns: Json }
      fn_corrida_lobby: {
        Args: { p_corrida: number; p_desde: string }
        Returns: Json
      }
      fn_corrida_minha: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_corrida_minha_de: { Args: { p_usuario: string }; Returns: Json }
      fn_corrida_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_corrida_palpitar: {
        Args: { p_alvo: string; p_corrida: number }
        Returns: Json
      }
      fn_corrida_pessoa_json: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["corrida_pessoas"]["Row"],
            Database["public"]["Tables"]["corrida_pessoas"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      fn_corrida_por_pessoas: {
        Args: {
          p_avulsos?: Json
          p_corredores: string[]
          p_corrida: number
          p_plateia: string[]
        }
        Returns: string[]
      }
      fn_corrida_posso_ver: { Args: { p_corrida: number }; Returns: boolean }
      fn_corrida_preencher: { Args: { p_corrida: number }; Returns: Json }
      fn_corrida_sala: { Args: { p_corrida: number }; Returns: Json }
      fn_corrida_tema: {
        Args: { p_corrida: number; p_tema: string }
        Returns: Json
      }
      fn_corrida_torcer: {
        Args: { p_barulho: number; p_corrida: number; p_emoji?: string }
        Returns: Json
      }
      fn_corrida_vencidas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_cracha_pedido_ligar: {
        Args: { p_ligado: boolean }
        Returns: undefined
      }
      fn_cracha_pedido_painel: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_creators_lab_descobridores: {
        Args: Record<PropertyKey, never>
        Returns: {
          descoberto_em: string
          foto_url: string
          nome: string
          posicao: number
          usuario_id: string
        }[]
      }
      fn_creators_lab_ranking: {
        Args: Record<PropertyKey, never>
        Returns: {
          duracao_ms: number
          foto_url: string
          jogado_em: string
          nome: string
          pontos: number
          posicao: number
          usuario_id: string
          venceu: boolean
          vidas_usadas: number
        }[]
      }
      fn_desafio_alcanca_empresa: {
        Args: { p_empresas: string[] }
        Returns: boolean
      }
      fn_desafio_chave_login: { Args: { p: string }; Returns: string }
      fn_desafio_cobranca_abri: {
        Args: { p_desafio: string }
        Returns: boolean
      }
      fn_desafio_cobranca_atual: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_desafio_cobranca_detalhe: {
        Args: { p_desafio?: string }
        Returns: Json
      }
      fn_desafio_cobranca_ler: {
        Args: { p_desafio: string; p_lote: string }
        Returns: number
      }
      fn_desafio_cobranca_ler_agora: {
        Args: { p_desafio: string }
        Returns: number
      }
      fn_desafio_cobranca_montar: {
        Args: { p_desafio: string; p_detalhe: boolean }
        Returns: Json
      }
      fn_desafio_cobranca_na_janela: {
        Args: { p_dias: string[]; p_premio: string }
        Returns: boolean
      }
      fn_desafio_cobranca_tv: { Args: { p_token: string }; Returns: Json }
      fn_desafio_contexto_equipe: {
        Args: { p_desafio_id: string }
        Returns: Json
      }
      fn_desafio_dados: { Args: { p_desafio_id: string }; Returns: Json }
      fn_desafio_diario: { Args: { p_desafio_id: string }; Returns: Json }
      fn_desafio_em_cartaz: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_desafio_empresas: {
        Args: { p_empresa_id: string; p_empresas: string[] }
        Returns: string[]
      }
      fn_desafio_eu_disputo: { Args: { p_regra: Json }; Returns: boolean }
      fn_desafio_lista: { Args: { p: Json }; Returns: string[] }
      fn_desafio_meta_valida: { Args: { p: Json }; Returns: boolean }
      fn_desafio_no_meu_alcance: {
        Args: { p_regra: Json; p_setor_id: string; p_visibilidade: string }
        Returns: boolean
      }
      fn_desafio_pessoas: { Args: { p_empresa_id: string }; Returns: Json }
      fn_desafio_pessoas_empresas: {
        Args: { p_empresas: string[] }
        Returns: Json
      }
      fn_desafio_pessoas_interna: {
        Args: { p_empresa_id: string }
        Returns: Json
      }
      fn_desafio_pessoas_multi: {
        Args: { p_convidados?: string[]; p_empresas: string[] }
        Returns: Json
      }
      fn_desafio_setores_disponiveis: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_desafio_super_admins: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_desafio_vale_atual: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_desafio_vale_atualizar_se_preciso: {
        Args: { p_desafio: string }
        Returns: undefined
      }
      fn_desafio_vale_calcular: { Args: { p_desafio: string }; Returns: number }
      fn_desafio_vale_concorrentes: {
        Args: { p_desafio: string; p_setor: string }
        Returns: {
          aprovados: number
          chances: number
          cupons: number
          nome: string
          perfil_id: string
        }[]
      }
      fn_desafio_vale_detalhe: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_desafio_vale_ja_vi: { Args: { p_desafio: string }; Returns: boolean }
      fn_desafio_vale_montar: {
        Args: { p_desafio: string; p_todos: boolean }
        Returns: Json
      }
      fn_desafio_vale_ranking: { Args: { p_setor?: string }; Returns: Json }
      fn_desafio_vale_recalcular: {
        Args: { p_desafio: string }
        Returns: number
      }
      fn_desafio_vale_setor_da_pessoa: {
        Args: { p_desafio: string; p_perfil: string }
        Returns: string
      }
      fn_desafio_vale_setor_json: {
        Args: { p_desafio: string; p_setor: string }
        Returns: Json
      }
      fn_desafio_vale_sortear: {
        Args: { p_refazer?: boolean; p_setor: string }
        Returns: Json
      }
      fn_desafio_vale_sorteio_previa: {
        Args: { p_setor: string }
        Returns: Json
      }
      fn_desafio_vale_vi: { Args: { p_desafio: string }; Returns: boolean }
      fn_desafio_vale_vistos: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_desligado_sai_de_tudo: { Args: { p_ids: string[] }; Returns: Json }
      fn_despedida_curtidas: {
        Args: { p_dispositivo: string; p_post: string }
        Returns: Json
      }
      fn_despedida_curtir: {
        Args: { p_curtir: boolean; p_dispositivo: string; p_post: string }
        Returns: Json
      }
      fn_despedida_estado: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_diario_resumo_mensal: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          dia_referencia: string
          fora_vinculo: boolean
          operador_id: string
          operador_nome: string
          operador_usuario: string
          setor_geral: string
          total_pagamentos: number
          total_recebido: number
        }[]
      }
      fn_diario_resumo_mes: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          total_dias: number
          total_recebido: number
        }[]
      }
      fn_direto_extra_ativo: {
        Args: { p_empresa_id: string; p_user_id: string }
        Returns: boolean
      }
      fn_direto_extra_definir: {
        Args: {
          p_ativo: boolean
          p_empresa_id: string
          p_escopo: string
          p_referencia_id: string
        }
        Returns: Json
      }
      fn_diretoria_cofen: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_diretoria_setores_do_mes: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          por_tipo: Json
          qtd_restante: number
          setor_id: string
          setor_nome: string
          total_acordos: number
          total_agendado: number
          total_nao_pago: number
          total_recebido: number
          total_restante: number
        }[]
      }
      fn_eh_cpf: { Args: { p_valor: string }; Returns: boolean }
      fn_elite_escala_no_dia: {
        Args: { p_data: string; p_empresa_id: string }
        Returns: {
          ordem: number
          perfil_id: string
          plantao: string
        }[]
      }
      fn_elite_plantao_historico: {
        Args: { p_ate?: string; p_de?: string; p_empresa_id: string }
        Returns: Json
      }
      fn_elite_plantao_hora: {
        Args: { p_data: string; p_empresa_id: string; p_plantao?: string }
        Returns: Json
      }
      fn_empresa_definir_ho_percentual: {
        Args: { p_empresa_id: string; p_percentual: number }
        Returns: number
      }
      fn_empresa_e_cobranca: { Args: { p_empresa: string }; Returns: boolean }
      fn_empresa_id_bookplay: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_empresas_acessiveis: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_empresas_visao: {
        Args: Record<PropertyKey, never>
        Returns: {
          cidades: string[]
          empresa_id: string
          nome: string
          produto: string
          regras: string[]
          setores: string[]
          slug: string
        }[]
      }
      fn_encerrar_ferias_diario: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_encerrar_ferias_vencidas: {
        Args: { p_empresa_id: string }
        Returns: string[]
      }
      fn_equipe_principal: { Args: { p_perfil: string }; Returns: string }
      fn_equipes_com_lideranca: {
        Args: { p_perfil: string }
        Returns: {
          equipe_id: string
          setor_id: string
        }[]
      }
      fn_equipes_de_alcance: { Args: { p_perfil: string }; Returns: string[] }
      fn_equipes_de_alcance_no_mes: {
        Args: { p_empresa_id: string; p_mes: string; p_perfil: string }
        Returns: string[]
      }
      fn_equipes_do_operador: {
        Args: { p_operador: string }
        Returns: {
          equipe_id: string
          setor_id: string
        }[]
      }
      fn_equipes_operadores_para_clone: {
        Args: { p_empresa: string }
        Returns: {
          equipe_id: string
          id: string
          nome: string
          perfil: string
          setor_id: string
        }[]
      }
      fn_exigir_sem_historico_fechado: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      fn_expurgar_cpf_chat: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_fechamento_alcanca: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_operador_id: string
        }
        Returns: boolean
      }
      fn_fechamento_mes_selar: {
        Args: { p_empresa_id: string; p_mes: string; p_motivo?: string }
        Returns: number
      }
      fn_fechamento_mes_selar_virada: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_fechamento_premiacoes_dados: {
        Args: { p_ano: number; p_empresa_id: string; p_mes: number }
        Returns: Json
      }
      fn_fechamento_salvar: {
        Args: {
          p_ano: number
          p_du_trabalhado: number
          p_empresa_id: string
          p_mes: number
          p_operador_id: string
          p_situacao: string
        }
        Returns: string
      }
      fn_fechamento_salvar_cracha: {
        Args: {
          p_ano: number
          p_cracha: string
          p_empresa_id: string
          p_mes: number
          p_operador_id: string
        }
        Returns: string
      }
      fn_feedback_excluir: { Args: { p_id: string }; Returns: string }
      fn_feedback_salvar: {
        Args: {
          p_data_feedback: string
          p_empresa_id: string
          p_id: string
          p_operador_id: string
          p_texto: string
        }
        Returns: string
      }
      fn_get_perfil_usuario: { Args: { uid: string }; Returns: string }
      fn_get_setor_usuario: { Args: { uid: string }; Returns: string }
      fn_importacoes_detalhe: {
        Args: { p_empresa_id: string; p_lote_id: string }
        Returns: {
          delta: number
          entrou_linhas: number
          entrou_valor: number
          saiu_linhas: number
          saiu_restaurado: number
          saiu_valor: number
          setor_id: string
          setor_nome: string
        }[]
      }
      fn_importacoes_historico: {
        Args: {
          p_empresa_id: string
          p_limite?: number
          p_mes?: string
          p_origem?: string
        }
        Returns: {
          arquivo: string
          atualizados: number
          descricao: string
          deu_errado: boolean
          estado: string
          evento_id: string
          inseridos: number
          linhas: number
          lote_id: string
          mes: string
          origem: string
          quando: string
          quem: string
          quem_id: string
          removidos: number
          setor_id: string
          setor_nome: string
          valor: number
        }[]
      }
      fn_indicacao_corrigir: {
        Args: {
          p_data_indicacao: string
          p_gestora: string
          p_id: string
          p_instituicao: string
          p_observacao: string
          p_operador_id: string
          p_telefone: string
        }
        Returns: string
      }
      fn_indicacao_excluir: { Args: { p_id: string }; Returns: string }
      fn_indicacao_telefone_chave: {
        Args: { p_telefone: string }
        Returns: string
      }
      fn_indicacoes_por_dia: {
        Args: { p_ate: string; p_de: string; p_empresa_id: string }
        Returns: {
          dia: string
          quantidade: number
        }[]
      }
      fn_indicacoes_ranking: {
        Args: { p_ate: string; p_de: string; p_empresa_id: string }
        Returns: {
          equipe_id: string
          equipe_nome: string
          operador_id: string
          operador_nome: string
          primeira: string
          quantidade: number
          ultima: string
        }[]
      }
      fn_indicacoes_salvar_lote: {
        Args: { p_empresa_id: string; p_itens: Json; p_operador_id: string }
        Returns: {
          gravadas: number
          repetidas: Json
        }[]
      }
      fn_instituicao_oficial: { Args: { p_texto: string }; Returns: string }
      fn_jornada_chave_ok: { Args: { p_tipo: string }; Returns: boolean }
      fn_jornada_contagem_dia: {
        Args: {
          p_dia: string
          p_empresa_id: string
          p_operador_id?: string
          p_operadores?: string[]
          p_setor_id?: string
        }
        Returns: Json
      }
      fn_jornada_excluir: { Args: { p_id: string }; Returns: undefined }
      fn_jornada_excluir_lote: { Args: { p_ids: string[] }; Returns: number }
      fn_jornada_exportar: {
        Args: { p_fim: string; p_grupo_id: string; p_ini: string }
        Returns: {
          data: string
          nr: string
        }[]
      }
      fn_jornada_faixas: { Args: { p_grupo_id: string }; Returns: Json }
      fn_jornada_faixas_no_limite: {
        Args: { p_extras: number[] }
        Returns: boolean
      }
      fn_jornada_faixas_salvar: {
        Args: { p_grupo: number[]; p_grupo_id: string; p_pessoas: Json }
        Returns: undefined
      }
      fn_jornada_gere: { Args: { p_grupo_id: string }; Returns: boolean }
      fn_jornada_grupo: {
        Args: { p_grupo_id: string }
        Returns: {
          empresa_id: string
          equipe_id: string
          grupo: string
          nome: string
          setor_id: string
          tipo: string
        }[]
      }
      fn_jornada_lancar: {
        Args: { p_data: string; p_grupo_id: string; p_nr: string }
        Returns: string
      }
      fn_jornada_lancar_lote: {
        Args: { p_grupo_id: string; p_itens: Json }
        Returns: Json
      }
      fn_jornada_lancar_para: {
        Args: {
          p_data: string
          p_grupo_id: string
          p_nr: string
          p_perfil_id: string
        }
        Returns: string
      }
      fn_jornada_lixeira: {
        Args: { p_grupo_id: string }
        Returns: {
          apagado_em: string
          data: string
          id: string
          nr: string
        }[]
      }
      fn_jornada_membro: { Args: { p_grupo_id: string }; Returns: boolean }
      fn_jornada_meta_pessoas_salvar: {
        Args: { p_grupo_id: string; p_metas: Json }
        Returns: undefined
      }
      fn_jornada_meta_salvar: {
        Args: { p_grupo_id: string; p_meta: number; p_periodo: string }
        Returns: undefined
      }
      fn_jornada_minhas_abas: {
        Args: { p_empresa_id: string }
        Returns: {
          equipe_nome: string
          grupo: string
          grupo_id: string
          grupo_nome: string
          pode_gerir: boolean
          setor_nome: string
          sou_membro: boolean
          tipo: string
        }[]
      }
      fn_jornada_nr_meu_no_mes: {
        Args: {
          p_data: string
          p_empresa_id: string
          p_nr: string
          p_perfil_id: string
          p_tipo: string
        }
        Returns: boolean
      }
      fn_jornada_nr_no_mes: {
        Args: {
          p_data: string
          p_empresa_id: string
          p_nr: string
          p_tipo: string
        }
        Returns: string
      }
      fn_jornada_nr_outros: {
        Args: {
          p_data: string
          p_empresa_id: string
          p_nr: string
          p_perfil_id: string
          p_tipo: string
        }
        Returns: Json
      }
      fn_jornada_painel: {
        Args: { p_dia: string; p_grupo_id: string }
        Returns: Json
      }
      fn_jornada_restaurar: { Args: { p_ids: string[] }; Returns: Json }
      fn_jornada_setor_ok: { Args: { p_setor_id: string }; Returns: boolean }
      fn_jornada_tipo_subgrupo: { Args: { p_nome: string }; Returns: string }
      fn_lixeira_restaurar: { Args: { p_item_id: string }; Returns: Json }
      fn_log_contexto: { Args: { p_header: string }; Returns: string }
      fn_log_diff: {
        Args: { p_antes: Json; p_depois: Json; p_ignorar?: string[] }
        Returns: Json
      }
      fn_log_login_recusado: {
        Args: { p_identificador: string; p_motivo?: string }
        Returns: undefined
      }
      fn_log_mascarar: { Args: { p_dados: Json }; Returns: Json }
      fn_log_registrar: {
        Args: {
          p_acao: string
          p_alvo_rotulo?: string
          p_alvo_tipo?: string
          p_antes?: Json
          p_campos?: string[]
          p_categoria?: string
          p_depois?: Json
          p_descricao?: string
          p_detalhes?: Json
          p_empresa_id?: string
          p_origem?: string
          p_registro_id?: string
          p_rota?: string
          p_severidade?: string
          p_tabela?: string
          p_usuario_id?: string
        }
        Returns: string
      }
      fn_log_rotulo_campo: { Args: { p_campo: string }; Returns: string }
      fn_logs_expurgar: {
        Args: { p_dias?: number; p_empresa_id?: string }
        Returns: number
      }
      fn_logs_resumo: {
        Args: {
          p_acao?: string
          p_ate?: string
          p_busca?: string
          p_categoria?: string
          p_de?: string
          p_empresa_id?: string
          p_origem?: string
          p_severidade?: string
          p_tabela?: string
          p_usuario_id?: string
        }
        Returns: Json
      }
      fn_logs_retencao_aplicar: { Args: { p_dias?: number }; Returns: number }
      fn_mes_fechado: { Args: { p_mes: string }; Returns: boolean }
      fn_mes_fechado_barrar: {
        Args: { p_mes: string; p_oque: string }
        Returns: undefined
      }
      fn_mes_texto: { Args: { p_ano: number; p_mes: number }; Returns: string }
      fn_mestre_abrir_lote: {
        Args: {
          p_arquivo: string
          p_empresa_id: string
          p_hash: string
          p_mes: string
        }
        Returns: string
      }
      fn_mestre_aplicar_no_analitico: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id: string }
        Returns: Json
      }
      fn_mestre_aplicar_no_analitico_interno: {
        Args: {
          p_empresa_id: string
          p_lote_id: string
          p_mes: string
          p_setor_id: string
        }
        Returns: Json
      }
      fn_mestre_carteira_classificar: {
        Args: {
          p_cidade_id: string
          p_cod: string
          p_empresa_id: string
          p_regra: string
        }
        Returns: undefined
      }
      fn_mestre_comparar_setores: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          cod_grupo_filtro: string
          diferenca: number
          estado: string
          mestre_colchao_fora: number
          mestre_comparavel: number
          mestre_contribuido: number
          mestre_emprestado_de: number
          mestre_emprestado_para: number
          mestre_fora_do_58: number
          mestre_proprio: number
          mestre_retencao: number
          mestre_total: number
          rotulo: string
          setor_id: string
          setor_nome: string
          sistema_ajustes: number
          sistema_analitico: number
          sistema_contrib_receptivo: number
          sistema_linhas: number
          sistema_total: number
        }[]
      }
      fn_mestre_conferencia: {
        Args: { p_empresa_id: string; p_limite?: number; p_mes: string }
        Returns: Json
      }
      fn_mestre_congelar_operadores: {
        Args: { p_lote_id: string }
        Returns: number
      }
      fn_mestre_conta_na_meta: {
        Args: { p_colchao: boolean; p_dt: string }
        Returns: boolean
      }
      fn_mestre_descartar_lote: {
        Args: { p_lote_id: string }
        Returns: undefined
      }
      fn_mestre_destino_equipe: {
        Args: {
          p_cod: string
          p_destino: string
          p_empresa_id: string
          p_setor_id?: string
          p_subgrupo: string
        }
        Returns: undefined
      }
      fn_mestre_devolver_ao_58: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id: string }
        Returns: Json
      }
      fn_mestre_diferenca_detalhe: {
        Args: {
          p_empresa_id: string
          p_limite?: number
          p_mes: string
          p_setor_id: string
        }
        Returns: Json
      }
      fn_mestre_diretoria_alternativos: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_mestre_diretoria_cidades: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_mestre_diretoria_dia: {
        Args: {
          p_dia: number
          p_dia_corte?: number
          p_empresa_id: string
          p_escopo?: string
          p_mes: string
        }
        Returns: Json
      }
      fn_mestre_diretoria_equipe_operadores: {
        Args: {
          p_cod_grupo: string
          p_dia_corte?: number
          p_empresa_id: string
          p_mes: string
          p_setor_id: string
          p_subgrupo: string
        }
        Returns: Json
      }
      fn_mestre_diretoria_equipes_dos_setores: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_mestre_diretoria_linhas: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: {
          cobradora: string
          cod_grupo_filtro: string
          dt_pgto: string
          nome_grupo_filtro: string
          origem: string
          recebido: number
          setor_id: string
          subgrupo_equipe: string
          tp_doc: string
        }[]
      }
      fn_mestre_diretoria_setor: {
        Args: {
          p_cod_grupo?: string
          p_dia_corte?: number
          p_empresa_id: string
          p_mes: string
          p_setor_id?: string
        }
        Returns: Json
      }
      fn_mestre_diretoria_setores: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_mestre_diretoria_visao_geral: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_mestre_divergencias: {
        Args: {
          p_classe?: string
          p_cobradora?: string
          p_empresa_id: string
          p_limite?: number
          p_mes: string
          p_setor_id?: string
        }
        Returns: {
          classe: string
          cobradora: string
          delta: number
          dia: string
          nr_documento: string
          operador_id: string
          operador_nome: string
          setor_id: string
          setor_nome: string
          situacao: string
          ultimo_dia_58: string
          valor_58: number
          valor_59: number
        }[]
      }
      fn_mestre_divergencias_resumo: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          classe: string
          nrs: number
          setor_id: string
          setor_nome: string
          ultimo_dia_58: string
          valor: number
        }[]
      }
      fn_mestre_e_equipe: { Args: { p_nome: string }; Returns: boolean }
      fn_mestre_emprestados: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          ajuste_valor: number
          cobradora: string
          de_carteira: string
          de_cod: string
          de_setor: string
          de_setor_id: string
          linhas: number
          operador_id: string
          operador_nome: string
          para_setor: string
          para_setor_id: string
          valor: number
        }[]
      }
      fn_mestre_emprestimo_do_setor: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          pessoas: number
          setor_id: string
          valor: number
        }[]
      }
      fn_mestre_equipes_do_mes: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          atualizado_em: string
          cod_grupo_filtro: string
          criado_em: string
          destino: string
          destino_setor_id: string | null
          empresa_id: string
          equipe_id: string | null
          estado: string
          id: string
          nome_subgrupo: string
          primeira_aparicao: string
          ultima_aparicao: string
        }[]
        SetofOptions: {
          from: "*"
          to: "mestre_equipes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_mestre_equipes_sugeridas: {
        Args: { p_empresa_id: string; p_mes: string; p_minimo?: number }
        Returns: {
          carteira: string
          cod_grupo_filtro: string
          concentracao: number
          equipe_id: string
          equipe_nome: string
          equipe_setor_id: string
          equipe_setor_nome: string
          linhas: number
          mesmo_setor: boolean
          nome_subgrupo: string
          pessoas: number
          pessoas_na_equipe: number
          setor_id: string
          setor_nome: string
          valor: number
        }[]
      }
      fn_mestre_fontes_dos_setores: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          fonte: string
          linhas_hoje: number
          linhas_projetado: number
          setor_id: string
          setor_nome: string
          tem_guardado: boolean
          tem_lote_59: boolean
          valor_hoje: number
          valor_projetado: number
        }[]
      }
      fn_mestre_grupos_do_mes: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          atualizado_em: string
          cidade_id: string | null
          classificada_em: string | null
          classificada_por_id: string | null
          cod_grupo_filtro: string
          criado_em: string
          empresa_id: string
          estado: string
          id: string
          nome_grupo_filtro: string
          observacao: string | null
          primeira_aparicao: string
          regra: string | null
          setor_id: string | null
          ultima_aparicao: string
          vinculado_em: string | null
          vinculado_por_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "mestre_grupos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_mestre_hash_do_lote_vigente: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: string
      }
      fn_mestre_inserir_linhas: {
        Args: { p_linhas: Json; p_lote_id: string }
        Returns: number
      }
      fn_mestre_linhas_do_operador: {
        Args: {
          p_cobradora: string
          p_cod: string
          p_empresa_id: string
          p_limite?: number
          p_mes: string
          p_subgrupo?: string
        }
        Returns: {
          cliente: string
          cod_cli: string
          colchao: boolean
          conta_na_meta: boolean
          dias_atraso: number
          dt_lig: string
          dt_pgto: string
          empresa_erp: string
          linha_num: number
          nr_documento: string
          parcela: string
          recebido: number
          setor_carimbado: string
          tipo: string
          tipo_venda: string
          titulo: string
          tp_doc: string
        }[]
      }
      fn_mestre_operador_detalhe: {
        Args: {
          p_cobradora: string
          p_dia_corte?: number
          p_empresa_id: string
          p_mes: string
        }
        Returns: Json
      }
      fn_mestre_operadores_da_equipe: {
        Args: {
          p_cod: string
          p_empresa_id: string
          p_mes: string
          p_subgrupo: string
        }
        Returns: {
          cobradora: string
          colchao_fora: number
          colchao_valor: number
          dias: number
          equipe_atual: string
          extra_valor: number
          integral_valor: number
          linhas: number
          nrs: number
          perfil_ativo: boolean
          perfil_id: string
          perfil_nome: string
          recebido: number
          setor_atual: string
        }[]
      }
      fn_mestre_operadores_divergentes: {
        Args: { p_cod: string; p_empresa_id: string; p_mes: string }
        Returns: {
          cobradora: string
          equipe_atual: string
          equipe_esperada: string
          nome_subgrupo: string
          perfil_id: string
          perfil_nome: string
          problema: string
          recebido: number
        }[]
      }
      fn_mestre_operadores_do_mes: {
        Args: { p_dia_corte?: number; p_empresa_id: string; p_mes: string }
        Returns: {
          carteiras: number
          cobradora: string
          fora_do_setor_dele: number
          linhas: number
          no_setor_dele: number
          nome: string
          operador_id: string
          setor_do_operador: string
          setor_do_operador_id: string
          subgrupos: number
          tem_perfil: boolean
          total: number
        }[]
      }
      fn_mestre_origens_do_grupo: {
        Args: { p_cod: string; p_empresa_id: string; p_mes: string }
        Returns: {
          cod_outro: string
          linhas: number
          origem: string
          rotulo: string
          soma: boolean
          tipo: string
          valor: number
        }[]
      }
      fn_mestre_projecao_analitico: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id?: string }
        Returns: {
          codigo: string
          data_pagamento: string
          forma_detalhe: string
          forma_pagamento: string
          instituicao: string
          linhas_no_59: number
          nome_cliente: string
          operador_id: string
          operador_usuario: string
          setor_id: string
          tipo_comissao: string
          valor_recebido: number
        }[]
      }
      fn_mestre_promover_lote: {
        Args: { p_completo?: boolean; p_lote_id: string }
        Returns: Json
      }
      fn_mestre_promover_lote_completo: {
        Args: { p_lote_id: string }
        Returns: Json
      }
      fn_mestre_resumo_equipes: {
        Args: { p_cod: string; p_empresa_id: string; p_mes: string }
        Returns: {
          cobradoras: number
          colchao_fora: number
          destino: string
          destino_setor_id: string
          destino_setor_nome: string
          e_equipe: boolean
          equipe_id: string
          equipe_nome: string
          estado: string
          extra_valor: number
          integral_valor: number
          linhas: number
          nome_subgrupo: string
          primeira_aparicao: string
          recebido: number
          ultima_aparicao: string
        }[]
      }
      fn_mestre_resumo_grupos: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          atestado_valor: number
          cobradoras: number
          cod_grupo_filtro: string
          colchao_fora: number
          colchao_valor: number
          contrib_extra: number
          contrib_integral: number
          dias: number
          emprestado_para: number
          emprestado_pessoas: number
          equipes: number
          estado: string
          extra_proprio: number
          integral_proprio: number
          linhas: number
          nome_cadastrado: string
          nome_no_relatorio: string
          para_outros_extra: number
          para_outros_integral: number
          primeira_aparicao: string
          recebido_proprio: number
          recebido_total: number
          saiu_outro_setor: number
          saiu_somente_geral: number
          sem_destino: number
          setor_id: string
          setor_nome: string
          ultima_aparicao: string
        }[]
      }
      fn_mestre_resumo_setores: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          dos_grupos: number
          grupos: number
          recebido_emprestado: number
          recebido_movido: number
          setor_id: string
          setor_nome: string
          total: number
        }[]
      }
      fn_mestre_setor_resolvido: {
        Args: {
          p_destino: string
          p_destino_setor_id: string
          p_setor_do_grupo: string
        }
        Returns: string
      }
      fn_mestre_setores_sem_grupo: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          setor_id: string
          setor_nome: string
          sistema_linhas: number
          sistema_total: number
        }[]
      }
      fn_mestre_sincronizar_analitico_aplicar: {
        Args: { p_empresa_id: string; p_lote_id: string; p_mes: string }
        Returns: Json
      }
      fn_mestre_vincular_equipe: {
        Args: {
          p_cod: string
          p_empresa_id: string
          p_equipe_id: string
          p_estado: string
          p_subgrupo: string
        }
        Returns: undefined
      }
      fn_mestre_vinculo_operadores: {
        Args: { p_cod: string; p_empresa_id: string; p_mes: string }
        Returns: {
          nome_subgrupo: string
          operadores: number
          sem_cadastro: number
          vinculados: number
        }[]
      }
      fn_meta_esta_bloqueada: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_referencia_id: string
          p_tipo: string
        }
        Returns: boolean
      }
      fn_metas_esta_validada: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_setor_id: string
        }
        Returns: boolean
      }
      fn_metas_reabrir_setor: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_motivo: string
          p_setor_id: string
        }
        Returns: {
          erro: string
          ok: boolean
        }[]
      }
      fn_metas_upsert: {
        Args: { p_payloads: Json }
        Returns: {
          bloqueados: Json
          salvos: number
        }[]
      }
      fn_metas_validar_setor: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_setor_id: string
        }
        Returns: {
          erro: string
          ok: boolean
        }[]
      }
      fn_meu_cracha_estado: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_meu_cracha_salvar: { Args: { p_cracha: string }; Returns: string }
      fn_meu_lugar_no_mes: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_meu_setor_das_permissoes: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_meus_setores: { Args: Record<PropertyKey, never>; Returns: string[] }
      fn_meus_setores_plateia: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_minhas_empresas: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_modo_leve_ler: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_multiempresa_cargo_permite: {
        Args: { p_perfil_id: string }
        Returns: boolean
      }
      fn_multiempresa_definir: {
        Args: { p_liberado: boolean; p_usuario_id: string }
        Returns: Json
      }
      fn_multiempresa_definir_empresa: {
        Args: {
          p_empresa_id: string
          p_liberado: boolean
          p_usuario_id: string
        }
        Returns: Json
      }
      fn_multiempresa_elegiveis: {
        Args: Record<PropertyKey, never>
        Returns: {
          cidade: string
          email: string
          empresa_id: string
          empresa_nome: string
          foto_url: string
          nome: string
          perfil: string
          regra: string
          setor_nome: string
          usuario_id: string
        }[]
      }
      fn_multiempresa_listar: {
        Args: Record<PropertyKey, never>
        Returns: {
          cargo_permite: boolean
          concedido_em: string
          concedido_por: string
          e_super_admin: boolean
          email: string
          empresa_id: string
          empresa_nome: string
          empresas_liberadas: Json
          foto_url: string
          nome: string
          perfil: string
          usuario_id: string
        }[]
      }
      fn_nascimento_avisar: { Args: { p_setor: string }; Returns: undefined }
      fn_nascimento_definir_foto: {
        Args: { p_caminho: string; p_id: string }
        Returns: undefined
      }
      fn_nascimento_e_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_nascimento_e_para: {
        Args: { p_perfil: string; p_setor: string }
        Returns: boolean
      }
      fn_nascimento_ids_visiveis: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_nascimento_liberar: {
        Args: { p_id: string; p_liberar: boolean }
        Returns: undefined
      }
      fn_nascimento_meu: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_nascimento_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_nascimento_recado: {
        Args: { p_id: string; p_texto: string }
        Returns: undefined
      }
      fn_nascimento_vi: { Args: { p_id: string }; Returns: undefined }
      fn_natal_abertura_marcar: {
        Args: { p_evento: string; p_video?: string }
        Returns: undefined
      }
      fn_natal_abertura_painel: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_natal_cidade_de: { Args: { p_usuario: string }; Returns: string }
      fn_natal_liberar: { Args: { p_liberar?: boolean }; Returns: string }
      fn_natal_livro_curtir: {
        Args: {
          p_cabine: number
          p_chave: number
          p_curtir: boolean
          p_semente: number
        }
        Returns: {
          curti: boolean
          curtidas: number
        }[]
      }
      fn_natal_livro_enviar: {
        Args: {
          p_cabine: number
          p_chave: number
          p_semente: number
          p_tirada_em: string
        }
        Returns: {
          enviou_eu: boolean
          enviou_par: boolean
        }[]
      }
      fn_natal_livro_estado: {
        Args: { p_cabine: number; p_chave: number; p_semente: number }
        Returns: {
          enviou_eu: boolean
          enviou_par: boolean
        }[]
      }
      fn_natal_livro_ler: {
        Args: Record<PropertyKey, never>
        Returns: {
          a_foto: string
          a_id: string
          a_nome: string
          a_setor: string
          b_foto: string
          b_id: string
          b_nome: string
          b_setor: string
          cabine: number
          chave: number
          enviou_eu: boolean
          enviou_par: boolean
          publicada_em: string
          semente: number
          tirada_em: string
        }[]
      }
      fn_natal_livro_ler_v2: {
        Args: Record<PropertyKey, never>
        Returns: {
          a_foto: string
          a_id: string
          a_nome: string
          a_setor: string
          b_foto: string
          b_id: string
          b_nome: string
          b_setor: string
          cabine: number
          chave: number
          curtidas: Json
          enviou_eu: boolean
          enviou_par: boolean
          numero: number
          publicada_em: string
          semente: number
          tirada_em: string
        }[]
      }
      fn_natal_minha_abertura: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_natal_quebra_nozes_ajustar_horario: {
        Args: {
          p_cidade: string
          p_dia: number
          p_indice: number
          p_minuto?: number
        }
        Returns: Json
      }
      fn_natal_quebra_nozes_chamar: {
        Args: { p_cidade: string; p_tipo: string }
        Returns: string
      }
      fn_natal_quebra_nozes_configurar: {
        Args: {
          p_automaticas?: boolean
          p_boletim?: boolean
          p_chamada_10h?: boolean
          p_sons?: boolean
        }
        Returns: undefined
      }
      fn_natal_quebra_nozes_destaques: {
        Args: { p_cidade?: string }
        Returns: Json
      }
      fn_natal_quebra_nozes_elenco: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_natal_quebra_nozes_lider: {
        Args: { p_cidade?: string; p_sessao: string }
        Returns: Json
      }
      fn_natal_quebra_nozes_parabenizar: {
        Args: { p_chave: string; p_cidade?: string; p_frase: number }
        Returns: boolean
      }
      fn_natal_quebra_nozes_posso_ouvir: {
        Args: { p_topico: string }
        Returns: boolean
      }
      fn_natal_roda_cabines: {
        Args: { p_chave: number }
        Returns: {
          cabine: number
          foto_url: string
          nome: string
          ordem: number
          perfil_id: string
          setor_nome: string
        }[]
      }
      fn_natal_roda_foto_da_dupla: {
        Args: { p_par: string }
        Returns: {
          cabine: number
          chave: number
          semente: number
          tirada_em: string
        }[]
      }
      fn_natal_roda_inscrever: {
        Args: { p_entrar: boolean }
        Returns: {
          inscrito: boolean
          tem_foto: boolean
          total: number
        }[]
      }
      fn_natal_roda_inscricao: {
        Args: Record<PropertyKey, never>
        Returns: {
          inscrito: boolean
          tem_foto: boolean
          total: number
        }[]
      }
      fn_natal_roda_minhas_fotos: {
        Args: Record<PropertyKey, never>
        Returns: {
          a_foto: string
          a_id: string
          a_nome: string
          a_setor: string
          b_foto: string
          b_id: string
          b_nome: string
          b_setor: string
          cabine: number
          chave: number
          numero: number
          semente: number
          tirada_em: string
        }[]
      }
      fn_natal_roda_numero_da_foto: {
        Args: { p_cabine: number; p_chave: number; p_semente: number }
        Returns: number
      }
      fn_natal_roda_registrar_foto: {
        Args: { p_cabine: number; p_chave: number; p_semente: number }
        Returns: {
          cabine: number
          chave: number
          nova: boolean
          semente: number
          tirada_em: string
        }[]
      }
      fn_natal_trem_configurar: {
        Args: { p_abre: string; p_ativo: boolean; p_fecha: string }
        Returns: Json
      }
      fn_natal_trem_estado: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_natal_trem_inscrever: {
        Args: { p_entrar: boolean }
        Returns: {
          inscrito: boolean
          tem_foto: boolean
          total: number
        }[]
      }
      fn_natal_trem_inscricao: {
        Args: Record<PropertyKey, never>
        Returns: {
          inscrito: boolean
          tem_foto: boolean
          total: number
        }[]
      }
      fn_natal_trem_na_fila: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_natal_trem_passageiros: {
        Args: { p_chave: number }
        Returns: {
          foto_url: string
          nome: string
          ordem: number
          perfil_id: string
          setor_nome: string
        }[]
      }
      fn_nome_sem_codigo: { Args: { p_nome: string }; Returns: string }
      fn_notificacoes_faxina: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_nr_campo_chave: {
        Args: { p_instituicao: string; p_nr_cliente: string }
        Returns: string
      }
      fn_nr_dono_conflitante: {
        Args: {
          p_campo: string
          p_empresa_id: string
          p_grupo_id?: string
          p_nr: string
          p_operador_id: string
        }
        Returns: string
      }
      fn_nr_exigir_livre: {
        Args: {
          p_campo: string
          p_empresa_id: string
          p_grupo_id?: string
          p_nr: string
          p_operador_id: string
        }
        Returns: undefined
      }
      fn_nr_registro_vigente: {
        Args: {
          p_campo: string
          p_empresa_id: string
          p_excluir_acordo_id?: string
          p_nr: string
        }
        Returns: {
          acordo_id: string
          id: string
          operador_id: string
          operador_nome: string
        }[]
      }
      fn_nr_titular_no_mes: {
        Args: {
          p_campo: string
          p_empresa_id: string
          p_nr: string
          p_operador_id: string
        }
        Returns: boolean
      }
      fn_numeros_alterar_situacao: {
        Args: {
          p_numero_id: string
          p_prazo_minutos?: number
          p_situacao: string
        }
        Returns: undefined
      }
      fn_numeros_autor_nome: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_numeros_avisar_prazos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_numeros_celular_visivel: {
        Args: { p_empresa_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_numeros_concluir_tratamento: {
        Args: { p_numero_id: string; p_observacao?: string }
        Returns: undefined
      }
      fn_numeros_devolver_a_lideranca: {
        Args: { p_motivo: string; p_numero_id: string; p_observacao?: string }
        Returns: undefined
      }
      fn_numeros_etiquetar: {
        Args: { p_etiquetas: string[]; p_numero_id: string }
        Returns: undefined
      }
      fn_numeros_etiquetas_validas: {
        Args: { p_etiquetas: string[] }
        Returns: boolean
      }
      fn_numeros_excluir: { Args: { p_numero_id: string }; Returns: string }
      fn_numeros_excluir_celular: {
        Args: { p_celular_id: string }
        Returns: string
      }
      fn_numeros_iniciar_tratamento: {
        Args: { p_numero_id: string }
        Returns: undefined
      }
      fn_numeros_lancar_ao_operador: {
        Args: { p_numero_id: string; p_operador_id: string }
        Returns: undefined
      }
      fn_numeros_liberar_ao_setor: {
        Args: { p_numero_id: string }
        Returns: undefined
      }
      fn_numeros_lixeira_esvaziar: {
        Args: { p_empresa_id: string }
        Returns: number
      }
      fn_numeros_lixeira_excluir_definitivo: {
        Args: { p_lixeira_id: string }
        Returns: number
      }
      fn_numeros_lixeira_mover_numero: {
        Args: { p_descricao: string; p_lote_id: string; p_numero_id: string }
        Returns: string
      }
      fn_numeros_lixeira_registrar: {
        Args: { p_descricao: string; p_numero_id: string; p_tipo: string }
        Returns: undefined
      }
      fn_numeros_lixeira_restaurar_celular: {
        Args: { p_lixeira_id: string }
        Returns: undefined
      }
      fn_numeros_lixeira_restaurar_numero: {
        Args: { p_lixeira_id: string }
        Returns: undefined
      }
      fn_numeros_manda_no_setor: {
        Args: { p_setor_id: string }
        Returns: boolean
      }
      fn_numeros_movimentacao: {
        Args: {
          p_etiquetas_antes?: string[]
          p_etiquetas_depois?: string[]
          p_motivo?: string
          p_numero_anterior?: string
          p_numero_id: string
          p_numero_novo?: string
          p_observacao?: string
          p_operador_destino_id?: string
          p_operador_origem_id?: string
          p_setor_destino_id?: string
          p_setor_origem_id?: string
          p_situacao_anterior?: string
          p_situacao_nova?: string
          p_tipo: string
        }
        Returns: undefined
      }
      fn_numeros_nucleo_administra: {
        Args: { p_empresa_id: string }
        Returns: boolean
      }
      fn_numeros_relancar_ao_nucleo: {
        Args: { p_motivo: string; p_numero_id: string; p_observacao?: string }
        Returns: undefined
      }
      fn_numeros_restaurar: {
        Args: { p_lixeira_id: string }
        Returns: undefined
      }
      fn_numeros_rotulo_etiqueta: {
        Args: { p_etiqueta: string }
        Returns: string
      }
      fn_numeros_rotulo_etiquetas: {
        Args: { p_etiquetas: string[] }
        Returns: string
      }
      fn_numeros_rotulo_motivo: { Args: { p_motivo: string }; Returns: string }
      fn_numeros_rotulo_situacao: {
        Args: { p_situacao: string }
        Returns: string
      }
      fn_numeros_setor_e_da_empresa: {
        Args: { p_empresa_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_numeros_setor_nucleo: {
        Args: { p_empresa_id: string }
        Returns: string
      }
      fn_numeros_sou_do_nucleo: {
        Args: { p_empresa_id: string }
        Returns: boolean
      }
      fn_numeros_visivel: {
        Args: {
          p_empresa_id: string
          p_operador_id: string
          p_setor_id: string
        }
        Returns: boolean
      }
      fn_operador_clonado_no_setor: {
        Args: { p_operador_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_operador_no_meu_alcance_de_equipe: {
        Args: { p_operador: string }
        Returns: boolean
      }
      fn_operador_setor_id: { Args: { p_operador_id: string }; Returns: string }
      fn_operadores_clonados_no_setor: {
        Args: { p_setor_id: string }
        Returns: string[]
      }
      fn_operadores_do_setor_cadastro: {
        Args: { p_setor_id: string }
        Returns: string[]
      }
      fn_operadores_transferidos: {
        Args: { p_empresa_id: string }
        Returns: {
          id: string
          nome: string
          usuario: string
        }[]
      }
      fn_origem_da_requisicao: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_ouvidoria_andar: {
        Args: {
          p_empresa: string
          p_m: string
          p_texto: string
          p_tipo: string
        }
        Returns: undefined
      }
      fn_ouvidoria_anexo_alcanca: {
        Args: { p_caminho: string; p_gerir: boolean }
        Returns: boolean
      }
      fn_ouvidoria_anexo_e_meu: {
        Args: { p_caminho: string }
        Returns: boolean
      }
      fn_ouvidoria_avisar_retornos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_ouvidoria_cofen_agendar_retorno: {
        Args: { p_id: string; p_nota: string; p_quando: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_alcanca: {
        Args: { p_gerir: boolean; p_setor_id: string }
        Returns: boolean
      }
      fn_ouvidoria_cofen_andamentos: {
        Args: { p_id: string }
        Returns: {
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          empresa_id: string
          id: string
          manifestacao_id: string
          ordem: number
          status_de: string | null
          status_para: string | null
          texto: string | null
          tipo: string
        }[]
        SetofOptions: {
          from: "*"
          to: "ouvidoria_andamentos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_ouvidoria_cofen_anexo_excluir: {
        Args: { p_anexo_id: string }
        Returns: undefined
      }
      fn_ouvidoria_cofen_anexo_registrar: {
        Args: {
          p_caminho: string
          p_id: string
          p_nome: string
          p_tamanho: number
          p_tipo: string
        }
        Returns: {
          caminho: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          id: string
          manifestacao_id: string
          nome: string
          setor_id: string
          tamanho: number | null
          tipo: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_anexos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_anexos: {
        Args: { p_id: string }
        Returns: {
          caminho: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          id: string
          manifestacao_id: string
          nome: string
          setor_id: string
          tamanho: number | null
          tipo: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ouvidoria_anexos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_ouvidoria_cofen_anotar: {
        Args: { p_id: string; p_texto: string }
        Returns: {
          autor_id: string | null
          autor_nome: string | null
          criado_em: string
          empresa_id: string
          id: string
          manifestacao_id: string
          ordem: number
          status_de: string | null
          status_para: string | null
          texto: string | null
          tipo: string
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_andamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_apagar_de_vez: {
        Args: { p_id: string }
        Returns: string[]
      }
      fn_ouvidoria_cofen_definir_acesso: {
        Args: { p_liberar: boolean; p_perfil_id: string; p_setor_id: string }
        Returns: string
      }
      fn_ouvidoria_cofen_encaminhamento: {
        Args: { p_acao: string; p_id: string; p_texto: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_etiqueta_excluir: {
        Args: { p_id: string }
        Returns: undefined
      }
      fn_ouvidoria_cofen_etiqueta_salvar: {
        Args: {
          p_cor: string
          p_id: string
          p_nome: string
          p_setor_id: string
        }
        Returns: {
          cor: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          nome: string
          setor_id: string
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_etiquetas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_etiquetas: {
        Args: { p_setor_id: string }
        Returns: {
          cor: string
          criado_em: string
          criado_por: string | null
          empresa_id: string
          id: string
          nome: string
          setor_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "ouvidoria_etiquetas"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_ouvidoria_cofen_excluir: { Args: { p_id: string }; Returns: undefined }
      fn_ouvidoria_cofen_grupo_excluir: {
        Args: { p_grupo_id: string }
        Returns: undefined
      }
      fn_ouvidoria_cofen_grupo_mover: {
        Args: { p_grupo_id: string; p_id: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_grupo_salvar: {
        Args: { p_dados: Json; p_id: string; p_setor_id: string }
        Returns: {
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string | null
          codigo: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          descricao: string
          empresa_id: string
          encerrado_em: string | null
          id: string
          numero: number
          providencia: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          setor_id: string
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_grupos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_grupos: {
        Args: { p_setor_id: string }
        Returns: {
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string | null
          codigo: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          descricao: string
          empresa_id: string
          encerrado_em: string | null
          id: string
          numero: number
          providencia: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          setor_id: string
          titulo: string
        }[]
        SetofOptions: {
          from: "*"
          to: "ouvidoria_grupos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_ouvidoria_cofen_listar: {
        Args: { p_setor_id: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_ouvidoria_cofen_lixeira: {
        Args: { p_setor_id: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_ouvidoria_cofen_pessoas: {
        Args: { p_setor_id: string }
        Returns: {
          cargo: string
          foto_url: string
          nome: string
          origem: string
          perfil_id: string
          tem_acesso: boolean
        }[]
      }
      fn_ouvidoria_cofen_restaurar: {
        Args: { p_id: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_retorno_dado: {
        Args: { p_id: string; p_texto: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_salvar: {
        Args: { p_dados: Json; p_id: string; p_setor_id: string }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_cofen_setores: {
        Args: Record<PropertyKey, never>
        Returns: {
          empresa_id: string
          pode_gerir: boolean
          setor_id: string
          setor_nome: string
        }[]
      }
      fn_ouvidoria_cofen_ticket: {
        Args: {
          p_acao: string
          p_id: string
          p_numero: string
          p_pedido: string
        }
        Returns: {
          acompanhar: boolean
          anuidades: number[]
          anuidades_etiquetas: NonNullable<Json>
          assunto: string
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          canal: string
          codigo: string
          codigo_cliente: string | null
          conselho_uf: string | null
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data_manifestacao: string
          data_resposta: string | null
          descricao: string
          empresa_id: string
          excluido_em: string | null
          excluido_por: string | null
          excluido_por_nome: string | null
          grupo_id: string | null
          id: string
          nome_profissional: string
          numero: number
          observacoes: string | null
          providencia: string | null
          responsavel_ciente_em: string | null
          responsavel_encaminhado_em: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          responsavel_respondeu_em: string | null
          responsavel_resposta_vista_em: string | null
          retorno_agendado_em: string | null
          retorno_agendado_nota: string | null
          retorno_agendado_por: string | null
          retorno_agendado_por_nome: string | null
          setor_id: string
          situacao_financeira: string | null
          status: string
          ticket_aberto_em: string | null
          ticket_aberto_por_nome: string | null
          ticket_numero: string | null
          ticket_pedido: string | null
          ticket_status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ouvidoria_manifestacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_ouvidoria_eh_cpf: { Args: { p_valor: string }; Returns: boolean }
      fn_ouvidoria_nivel: {
        Args: { target_empresa_id: string }
        Returns: string
      }
      fn_perfil_tem: {
        Args: { p_chave: string; p_perfil: string }
        Returns: boolean
      }
      fn_perfis_das_minhas_equipes: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_perfis_dos_meus_setores: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_permissoes_catalogo: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_acompanhamento_20260915: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_acordos_cofen_20261105: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_agendados_20261123: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_assistente_adm_20260911: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_banco_horas_20261118: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_calendario_20261006: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_campanha_20261002: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_campanha_elite_20261016: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_campanhas_whatsapp_20261007: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_campos_20260906: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_cantina_20261022: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_carteira_20261003: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_chips_fisicos_20260921: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_comissao_por_meta_20260911: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_dashboard_adm_20260911: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_desafios2_20260903: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_desempenho_dia_20261013: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_elite_20260919: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_equipe_20260903: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_fechamento_20260914: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_fechamento_so_super_admin_20261029: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_grupos_20260901: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_ias_20261002: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_importar_994_20261027: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_indicacoes_20260915: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_jornada_20261104: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_lixeira_numeros_20260911: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_meta_vendas_20260915: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_modulos_20260827: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_numeros_20260910: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_ouvidoria_cofen_20261106: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_premiacao_20260903: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_projecao_20260915: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_quadro_pessoal_20261113: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_ranking_20260903: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_ranking_quitacao_20261006: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_ranking_quitacao_setor_20261112: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_remocao_20260831: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_remocao_20260905: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_remocao_20261004: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_remocao_colchao_20261021: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_remocao_modo_tv_20261013: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_robo_59_20260914: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_selo_20261031: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_tickets_excluir_20260914: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_tornar_direto_20260930: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_tv_20260902: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_venda_na_meta_20260921: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_vendas_20260915: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_catalogo_antes_vendas_lote_20260915: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          explicita: boolean
          padrao: string[]
          tenants: string[]
        }[]
      }
      fn_permissoes_do_cargo: {
        Args: { p_cargo: string; p_empresa: string; p_setor: string }
        Returns: Json
      }
      fn_permissoes_semear_empresa: {
        Args: { p_empresa_id: string }
        Returns: number
      }
      fn_pesquisa_experiencia_eh_comercial: {
        Args: { p_empresa_id: string }
        Returns: boolean
      }
      fn_pessoas_das_equipes: {
        Args: { p_equipes: string[] }
        Returns: string[]
      }
      fn_pessoas_no_alcance_do_setor: {
        Args: { p_setor_id: string }
        Returns: string[]
      }
      fn_pet_admin_ajustar_moedas:
        | {
            Args: { p_delta: number; p_usuario: string }
            Returns: {
              moedas_total: number
              ok: boolean
            }[]
          }
        | {
            Args: { p_delta: number; p_motivo: string; p_usuario: string }
            Returns: {
              moedas_total: number
              ok: boolean
            }[]
          }
      fn_pet_admin_listar: {
        Args: Record<PropertyKey, never>
        Returns: {
          cargo: string
          moedas: number
          moedas_ganhas_total: number
          moedas_gastas_total: number
          nivel: number
          nome: string
          qtd_itens: number
          roupa_equipada: string
          streak: number
          ultimo_dia_ativo: string
          usuario_id: string
          xp: number
        }[]
      }
      fn_pet_comprar_item: {
        Args: { p_item_id: string }
        Returns: {
          erro: string
          moedas_total: number
          ok: boolean
        }[]
      }
      fn_pet_dias_disponiveis: {
        Args: Record<PropertyKey, never>
        Returns: {
          delta: number
          dia: string
          ja_resgatado: number
          setor_id: string
          total_dia: number
        }[]
      }
      fn_pet_discrepancias_validacao: {
        Args: { p_ano: number; p_empresa_id: string; p_mes: number }
        Returns: {
          dia_referencia: string
          diferenca: number
          moedas_creditadas: number
          setor_id: string
          setor_nome: string
          usuario_id: string
          usuario_nome: string
          valor_atual: number
          valor_validado: number
        }[]
      }
      fn_pet_estado_get: {
        Args: Record<PropertyKey, never>
        Returns: {
          atualizado_em: string
          criado_em: string
          dormindo: boolean
          itens_desbloqueados: NonNullable<Json>
          moedas: number
          moedas_ganhas_total: number
          moedas_gastas_total: number
          nivel: number
          roupa_equipada: string
          streak: number
          ultimo_dia_ativo: string | null
          usuario_id: string
          xp: number
        }
        SetofOptions: {
          from: "*"
          to: "pet_estado"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_pet_gastar_moedas: {
        Args: { p_item?: string; p_valor: number }
        Returns: {
          moedas_total: number
          ok: boolean
        }[]
      }
      fn_pet_nome_resultado: {
        Args: Record<PropertyKey, never>
        Returns: {
          empresa_id: string
          empresa_slug: string
          nome_escolhido: string
          votos: number
        }[]
      }
      fn_pet_recompensa_disponivel: {
        Args: Record<PropertyKey, never>
        Returns: {
          moedas_disponivel: number
          valor_disponivel: number
        }[]
      }
      fn_pet_resgatar_recompensa: {
        Args: Record<PropertyKey, never>
        Returns: {
          moedas_creditadas: number
          moedas_total: number
          valor_base: number
        }[]
      }
      fn_pet_salvar_visual: {
        Args: { p_dormindo: boolean; p_roupa: string }
        Returns: undefined
      }
      fn_pet_taxa: { Args: Record<PropertyKey, never>; Returns: number }
      fn_pix_bonus_recarimbar: { Args: { p_empresa: string }; Returns: number }
      fn_pix_bonus_vigente: {
        Args: { p_criado_em: string; p_empresa: string; p_setor: string }
        Returns: number
      }
      fn_pix_comissao_da_linha: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["pix_automatico_acordos"]["Row"],
            Database["public"]["Tables"]["pix_automatico_acordos"]["ComputedFields"]
          >
        }
        Returns: number
      }
      fn_pix_dias_uteis_apos: {
        Args: { p_base: string; p_dias: number }
        Returns: string
      }
      fn_pix_expurga_desaprovados: {
        Args: { p_empresa_id: string }
        Returns: number
      }
      fn_pix_expurga_desaprovados_job: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_pix_lixeira_purgar: { Args: { p_empresa_id: string }; Returns: number }
      fn_pix_log: {
        Args: {
          p_acao: string
          p_acordo_id: string
          p_antes?: Json
          p_depois?: Json
          p_descricao: string
          p_empresa_id: string
          p_nr: string
          p_operador_id: string
          p_operador_nome: string
          p_valor: number
        }
        Returns: undefined
      }
      fn_pix_mes: { Args: { p_instante: string }; Returns: string }
      fn_pix_nr_mantido_descricao: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["pix_automatico_nr_pedidos"]["Row"],
            Database["public"]["Tables"]["pix_automatico_nr_pedidos"]["ComputedFields"]
          >
        }
        Returns: string
      }
      fn_pix_nr_normalizar: { Args: { p_nr: string }; Returns: string }
      fn_pix_nr_pedido_cancelar: {
        Args: { p_pedido_id: string }
        Returns: undefined
      }
      fn_pix_nr_pedido_decidir: {
        Args: {
          p_aprovar: boolean
          p_lado?: string
          p_motivo?: string
          p_pedido_id: string
        }
        Returns: {
          acordo_id: string | null
          conflito_acordo_id: string | null
          conflito_em: string | null
          conflito_operador: string | null
          conflito_operador_id: string | null
          conflito_setor_id: string | null
          conflito_status: string | null
          conflito_valor: number | null
          criado_em: string
          criado_por: string | null
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          decisao_motivo: string | null
          empresa_id: string
          extra: boolean
          id: string
          motivo: string | null
          nr_cliente: string
          operador_id: string
          operador_nome: string | null
          setor_id: string | null
          status: string
          valor: number
        }
        SetofOptions: {
          from: "*"
          to: "pix_automatico_nr_pedidos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_pix_nr_pedir: {
        Args: {
          p_extra?: boolean
          p_motivo?: string
          p_nr_cliente: string
          p_operador_id: string
          p_valor: number
        }
        Returns: {
          acordo_id: string | null
          conflito_acordo_id: string | null
          conflito_em: string | null
          conflito_operador: string | null
          conflito_operador_id: string | null
          conflito_setor_id: string | null
          conflito_status: string | null
          conflito_valor: number | null
          criado_em: string
          criado_por: string | null
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          decisao_motivo: string | null
          empresa_id: string
          extra: boolean
          id: string
          motivo: string | null
          nr_cliente: string
          operador_id: string
          operador_nome: string | null
          setor_id: string | null
          status: string
          valor: number
        }
        SetofOptions: {
          from: "*"
          to: "pix_automatico_nr_pedidos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_pix_pode_ajustar_saldo: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_pix_pode_decidir_lado: {
        Args: { p_empresa_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_pix_premiacao_marcar_pagamento:
        | {
            Args: {
              p_empresa_id: string
              p_mes: string
              p_operador_id: string
              p_pago: boolean
            }
            Returns: {
              atualizado_em: string
              atualizado_por: string | null
              atualizado_por_nome: string | null
              empresa_id: string
              id: number
              mes: string
              operador_id: string
              operador_nome: string
              pago: boolean
              pago_em: string | null
              pago_por: string | null
              pago_por_nome: string | null
              valor_pago: number | null
            }
            SetofOptions: {
              from: "*"
              to: "pix_automatico_premiacoes_pagamento"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_empresa_id: string
              p_mes: string
              p_operador_id: string
              p_pago: boolean
              p_valor_pago: number
            }
            Returns: {
              atualizado_em: string
              atualizado_por: string | null
              atualizado_por_nome: string | null
              empresa_id: string
              id: number
              mes: string
              operador_id: string
              operador_nome: string
              pago: boolean
              pago_em: string | null
              pago_por: string | null
              pago_por_nome: string | null
              valor_pago: number | null
            }
            SetofOptions: {
              from: "*"
              to: "pix_automatico_premiacoes_pagamento"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      fn_pix_restaurar_lixeira: { Args: { p_item_id: string }; Returns: string }
      fn_pix_saldo_aplicar: {
        Args: { p_acordo_id: string }
        Returns: {
          ajuste_em: string | null
          ajuste_motivo: string | null
          ajuste_por: string | null
          ajuste_por_nome: string | null
          ajuste_valor: number | null
          atualizado_em: string
          avaliado_em: string | null
          avaliado_por: string | null
          avaliado_por_nome: string | null
          bonus_pct: number | null
          comissao_fixa: number | null
          criado_em: string
          duplicidade_autorizada: boolean
          empresa_id: string
          extra: boolean
          id: string
          nr_cliente: string
          operador_id: string
          operador_nome: string | null
          pago: boolean
          pago_em: string | null
          pago_por: string | null
          pago_por_nome: string | null
          pct_comissao: number | null
          setor_id: string | null
          status: string
          valor: number
        }
        SetofOptions: {
          from: "*"
          to: "pix_automatico_acordos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_pix_saldo_auto: {
        Args: { p_empresa: string; p_operador: string }
        Returns: string
      }
      fn_pix_saldo_definir: {
        Args: {
          p_empresa_id: string
          p_motivo?: string
          p_operador_id: string
          p_somar?: boolean
          p_valor: number
        }
        Returns: {
          acordo_id: string | null
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          empresa_id: string
          id: string
          motivo: string | null
          operador_id: string
          operador_nome: string | null
          reservado_em: string | null
          setor_id: string | null
          valor: number
        }
        SetofOptions: {
          from: "*"
          to: "pix_automatico_saldos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_pix_saldo_do_mes_atual: {
        Args: { p_criado_em: string }
        Returns: boolean
      }
      fn_pix_saldo_gravar_parte: {
        Args: {
          p_acordo_id: string
          p_motivo: string
          p_parcela: number
          p_por: string
          p_por_nome: string
        }
        Returns: {
          ajuste_em: string | null
          ajuste_motivo: string | null
          ajuste_por: string | null
          ajuste_por_nome: string | null
          ajuste_valor: number | null
          atualizado_em: string
          avaliado_em: string | null
          avaliado_por: string | null
          avaliado_por_nome: string | null
          bonus_pct: number | null
          comissao_fixa: number | null
          criado_em: string
          duplicidade_autorizada: boolean
          empresa_id: string
          extra: boolean
          id: string
          nr_cliente: string
          operador_id: string
          operador_nome: string | null
          pago: boolean
          pago_em: string | null
          pago_por: string | null
          pago_por_nome: string | null
          pct_comissao: number | null
          setor_id: string | null
          status: string
          valor: number
        }
        SetofOptions: {
          from: "*"
          to: "pix_automatico_acordos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_pix_saldo_limpar_partes: {
        Args: { p_empresa: string; p_operador: string }
        Returns: string
      }
      fn_pix_saldo_parcela: {
        Args: { p_comissao: number; p_saldo: number }
        Returns: number
      }
      fn_pix_saldo_ponteiro: {
        Args: { p_empresa: string; p_operador: string }
        Returns: string
      }
      fn_pix_saldo_reservado: {
        Args: { p_empresa: string; p_operador: string }
        Returns: number
      }
      fn_pix_saldo_retirar: {
        Args: { p_acordo_id: string }
        Returns: {
          ajuste_em: string | null
          ajuste_motivo: string | null
          ajuste_por: string | null
          ajuste_por_nome: string | null
          ajuste_valor: number | null
          atualizado_em: string
          avaliado_em: string | null
          avaliado_por: string | null
          avaliado_por_nome: string | null
          bonus_pct: number | null
          comissao_fixa: number | null
          criado_em: string
          duplicidade_autorizada: boolean
          empresa_id: string
          extra: boolean
          id: string
          nr_cliente: string
          operador_id: string
          operador_nome: string | null
          pago: boolean
          pago_em: string | null
          pago_por: string | null
          pago_por_nome: string | null
          pct_comissao: number | null
          setor_id: string | null
          status: string
          valor: number
        }
        SetofOptions: {
          from: "*"
          to: "pix_automatico_acordos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_pix_valor_br: { Args: { p_valor: number }; Returns: string }
      fn_player_musicas_apagar_teste: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_player_musicas_devolver: {
        Args: { p_motivo: string; p_perfil: string }
        Returns: undefined
      }
      fn_player_musicas_enviar: {
        Args: { p_musicas: Json }
        Returns: undefined
      }
      fn_player_musicas_liberar: {
        Args: {
          p_liberar: boolean
          p_sem_setor?: boolean
          p_setores?: string[]
        }
        Returns: undefined
      }
      fn_player_musicas_minha: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_player_musicas_painel: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_pm_e_para: { Args: { p_perfil: string }; Returns: boolean }
      fn_pm_no_publico: { Args: { p_perfil: string }; Returns: boolean }
      fn_pm_setores: { Args: { p_perfil: string }; Returns: string[] }
      fn_pode_autorizar_pedido: {
        Args: { p_empresa_id: string; p_setores: string[] }
        Returns: boolean
      }
      fn_pode_editar_foto_setor: {
        Args: { p_setor_id: string }
        Returns: boolean
      }
      fn_pode_gerir_acordo: {
        Args: { p_operador_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_pode_tornar_direto: {
        Args: { p_empresa_id: string; p_setores: string[] }
        Returns: boolean
      }
      fn_pp_conciliacao_setor: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_pp_ho_percentual: { Args: Record<PropertyKey, never>; Returns: number }
      fn_pp_pagamento_setor_por_dia: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: Json
      }
      fn_pp_relatorio: {
        Args: { p_acao: string; p_dados: Json }
        Returns: Json
      }
      fn_pp_relatorio_acesso: { Args: { p_empresa: string }; Returns: boolean }
      fn_presenca_bater: {
        Args: { p_empresa: string; p_versao?: string }
        Returns: Json
      }
      fn_presenca_sair: { Args: Record<PropertyKey, never>; Returns: undefined }
      fn_presenca_varrer: { Args: Record<PropertyKey, never>; Returns: number }
      fn_profissional_registrar_uf: {
        Args: {
          p_codigo: string
          p_empresa_id: string
          p_estado_uf: string
          p_nome?: string
        }
        Returns: string
      }
      fn_push_chat_pegar: { Args: { p_limite?: number }; Returns: Json }
      fn_push_concluir: {
        Args: { p_falha: number[]; p_ok: number[] }
        Returns: undefined
      }
      fn_push_concluir_saidas: {
        Args: { p_falha: number[]; p_ok: number[] }
        Returns: undefined
      }
      fn_push_definir_preferencia: {
        Args: { p_chave: string; p_ligado: boolean }
        Returns: boolean
      }
      fn_push_definir_resumo_equipe: {
        Args: { p_ligado: boolean }
        Returns: boolean
      }
      fn_push_destinatarios_equipe: {
        Args: { p_chave: string }
        Returns: {
          empresa_id: string
          equipe_id: string
          perfil_id: string
        }[]
      }
      fn_push_destinatarios_resumo: {
        Args: Record<PropertyKey, never>
        Returns: {
          empresa_id: string
          equipe_id: string
          perfil_id: string
        }[]
      }
      fn_push_destinatarios_setor: {
        Args: { p_chave: string }
        Returns: {
          empresa_id: string
          perfil_id: string
          setor_id: string
        }[]
      }
      fn_push_disparar: { Args: Record<PropertyKey, never>; Returns: undefined }
      fn_push_equipes_na_meta: {
        Args: { p_empresas: string[]; p_mes: string }
        Returns: {
          empresa_id: string
          equipe_id: string
        }[]
      }
      fn_push_gerentes_das_equipes: {
        Args: { p_chave: string; p_equipes: string[] }
        Returns: {
          equipe_id: string
          perfil_id: string
          setor_id: string
          setor_nome: string
        }[]
      }
      fn_push_inscrever: {
        Args: {
          p_aparelho: string
          p_auth: string
          p_empresa_id: string
          p_endpoint: string
          p_p256dh: string
        }
        Returns: undefined
      }
      fn_push_metas_da_rodada: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_push_metas_equipe_batidas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_push_minhas_preferencias: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_push_operadores_na_faixa: {
        Args: { p_empresas: string[]; p_mes: string }
        Returns: {
          empresa_id: string
          faixa: number
          perfil_id: string
        }[]
      }
      fn_push_pegar_lote: { Args: { p_limite?: number }; Returns: Json }
      fn_push_pegar_saidas: { Args: { p_limite?: number }; Returns: Json }
      fn_push_pode_receber: {
        Args: { p_empresa: string; p_perfil: string }
        Returns: boolean
      }
      fn_push_quem_lidera: {
        Args: { p_empresas: string[] }
        Returns: {
          equipe_id: string
          perfil_id: string
        }[]
      }
      fn_push_recebido_dos_setores: {
        Args: { p_fim: string; p_ini: string; p_setores: string[] }
        Returns: {
          em_ho: boolean
          empresa_id: string
          qtd: number
          setor_id: string
          total: number
        }[]
      }
      fn_push_resumo_disparar: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_push_resumo_equipe_ligado: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_push_resumo_equipes: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_push_rodada_setores: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_push_segredo_confere: { Args: { p_segredo: string }; Returns: boolean }
      fn_push_setores_disparar: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_push_setores_na_meta: {
        Args: { p_mes: string }
        Returns: {
          em_ho: boolean
          empresa_id: string
          setor_id: string
          total: number
        }[]
      }
      fn_radio_avancar: {
        Args: { p_motivo?: string; p_rodada: number }
        Returns: Json
      }
      fn_radio_candidata_trocar: {
        Args: { p_posicao: number; p_rodada: number; p_video: string }
        Returns: Json
      }
      fn_radio_candidatas: { Args: { p_fora: string }; Returns: Json }
      fn_radio_candidatas_sortear: { Args: { p_rodada: number }; Returns: Json }
      fn_radio_catalogo: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_radio_conferir_votacao: {
        Args: {
          p_rodada: number
          r: Omit<
            Database["public"]["Tables"]["radio"]["Row"],
            Database["public"]["Tables"]["radio"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      fn_radio_estado: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_radio_estilo_apagar: { Args: { p_id: number }; Returns: undefined }
      fn_radio_estilo_salvar: {
        Args: {
          p_ativo: boolean
          p_id: number
          p_nome: string
          p_playlist: string
        }
        Returns: number
      }
      fn_radio_importar: {
        Args: { p_estilo: number; p_musicas: Json; p_substituir?: boolean }
        Returns: Json
      }
      fn_radio_ler: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_radio_ligar: { Args: { p_ligar: boolean }; Returns: Json }
      fn_radio_musica_json: { Args: { p_video: string }; Returns: Json }
      fn_radio_musica_tirar: { Args: { p_video: string }; Returns: number }
      fn_radio_musicas: { Args: { p_busca?: string }; Returns: Json }
      fn_radio_pode_ouvir: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_radio_tocar: { Args: { p_video: string }; Returns: Json }
      fn_radio_virar: {
        Args: { p_motivo: string; p_video: string }
        Returns: undefined
      }
      fn_radio_votar: {
        Args: { p_rodada: number; p_video: string }
        Returns: Json
      }
      fn_ranking_quitacao: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id: string }
        Returns: Json
      }
      fn_ranking_quitacao_avisar: {
        Args: { p_empresa_id: string }
        Returns: undefined
      }
      fn_ranking_quitacao_calcular: {
        Args: {
          p_empresa_id: string
          p_mes: string
          p_quem: string
          p_setor_id: string
        }
        Returns: Json
      }
      fn_ranking_quitacao_definir_setor: {
        Args: {
          p_ativo: boolean
          p_config?: Json
          p_empresa_id: string
          p_premios?: number[]
          p_setor_id: string
        }
        Returns: undefined
      }
      fn_ranking_quitacao_importar: {
        Args: {
          p_empresa_id: string
          p_linhas: Json
          p_mes: string
          p_setores?: string[]
        }
        Returns: number
      }
      fn_ranking_quitacao_previa: {
        Args: { p_empresa_id: string; p_mes: string; p_operadores: string[] }
        Returns: {
          no_arquivo: number
          no_banco: number
          setor_id: string
          setor_nome: string
        }[]
      }
      fn_realtime_despachar: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_realtime_posso_ouvir_chat: {
        Args: { p_topico: string }
        Returns: boolean
      }
      fn_realtime_posso_ouvir_corrida: {
        Args: { p_topico: string }
        Returns: boolean
      }
      fn_realtime_posso_ouvir_empresa: {
        Args: { p_topico: string }
        Returns: boolean
      }
      fn_realtime_posso_ouvir_usuario: {
        Args: { p_topico: string }
        Returns: boolean
      }
      fn_realtime_sinal_emitir: {
        Args: { p_forcar?: boolean; p_payload: Json; p_topico: string }
        Returns: boolean
      }
      fn_realtime_sinal_juntar: { Args: { p_payloads: Json }; Returns: Json }
      fn_recebido_por_equipe:
        | {
            Args: {
              p_com_ajustes?: boolean
              p_empresas: string[]
              p_fim: string
              p_ini: string
              p_mes: string
            }
            Returns: {
              equipe_id: string
              qtd: number
              total: number
              total_ho: number
            }[]
          }
        | {
            Args: {
              p_chegada_ate: string
              p_chegada_de: string
              p_com_ajustes: boolean
              p_empresas: string[]
              p_fim: string
              p_ini: string
              p_mes: string
            }
            Returns: {
              equipe_id: string
              qtd: number
              total: number
              total_ho: number
            }[]
          }
      fn_recebido_por_setor:
        | {
            Args: {
              p_empresas: string[]
              p_fim: string
              p_ini: string
              p_mes: string
            }
            Returns: {
              qtd: number
              setor_id: string
              total: number
              total_ho: number
            }[]
          }
        | {
            Args: {
              p_chegada_ate: string
              p_chegada_de: string
              p_empresas: string[]
              p_fim: string
              p_ini: string
              p_mes: string
            }
            Returns: {
              qtd: number
              setor_id: string
              total: number
              total_ho: number
            }[]
          }
      fn_recebimento_indireto_mes: {
        Args: { p_empresa_id: string; p_mes: string; p_operadores?: string[] }
        Returns: {
          operador_id: string
          qtd: number
          total_bruto: number
        }[]
      }
      fn_relatorio_945: {
        Args: { p_acao: string; p_dados: Json }
        Returns: Json
      }
      fn_relatorio_assinatura: {
        Args: { p_empresa_id: string; p_tipo: string }
        Returns: {
          colunas: string[]
          importacoes: number
          visto_em: string
        }[]
      }
      fn_relatorio_assinatura_registrar: {
        Args: { p_colunas: string[]; p_empresa_id: string; p_tipo: string }
        Returns: undefined
      }
      fn_relatorio_reabrir_setor: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_motivo: string
          p_origem?: string
          p_setor_id: string
        }
        Returns: {
          dias_removidos: number
          erro: string
          ok: boolean
        }[]
      }
      fn_relatorio_setor_importar: {
        Args: {
          p_arquivo: string
          p_linhas: Json
          p_mes: string
          p_relatorio: string
          p_setor_id: string
        }
        Returns: Json
      }
      fn_relatorio_status_validacao: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_setor_id: string
        }
        Returns: {
          dias_com_dado: number
          dias_validados: number
          origem: string
          valor_atual: number
          valor_validado: number
        }[]
      }
      fn_relatorio_validar_setor: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_origem?: string
          p_setor_id: string
        }
        Returns: {
          dias_validados: number
          erro: string
          ok: boolean
        }[]
      }
      fn_retrato_pessoas_do_alcance: {
        Args: {
          p_empresa_id: string
          p_equipes: string[]
          p_mes: string
          p_setores: string[]
        }
        Returns: string[]
      }
      fn_rh_abrir_competencia: {
        Args: {
          p_competencia: string
          p_empresa_id: string
          p_mes_apuracao?: string
          p_prazo?: string
        }
        Returns: {
          aberto_em: string
          aberto_por: string | null
          aberto_por_nome: string | null
          atualizado_em: string
          competencia: string
          criado_em: string
          empresa_id: string
          finalizado_em: string | null
          finalizado_por: string | null
          finalizado_por_nome: string | null
          id: string
          mes_apuracao: string
          observacao: string | null
          prazo: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "rh_fechamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_aprovar_equipe: {
        Args: { p_equipe_id: string; p_fechamento_id: string }
        Returns: number
      }
      fn_rh_aprovar_operador: {
        Args: { p_lancamento_id: string }
        Returns: {
          atualizado_em: string
          celula_snapshot: string
          cracha_snapshot: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          devolucao_escopo: string | null
          dispensado: boolean
          dispensado_por: string | null
          dispensado_por_nome: string | null
          empresa_id: string
          enviado_em: string | null
          equipe_id_snapshot: string | null
          equipe_nome_snapshot: string | null
          fechamento_id: string
          id: string
          meta_snapshot: number | null
          motivo_devolucao: string | null
          motivo_dispensa: string | null
          nome_snapshot: string
          observacao: string | null
          operador_id: string
          percentual_snapshot: number | null
          preenchido_em: string | null
          preenchido_por: string | null
          preenchido_por_nome: string | null
          recebido_snapshot: number | null
          setor_id_snapshot: string
          setor_nome_snapshot: string
          status: string
          tipo_remuneracao_snapshot: string
          validado_em: string | null
          validado_por: string | null
          validado_por_nome: string | null
          valor: number | null
        }
        SetofOptions: {
          from: "*"
          to: "rh_lancamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_concluir_equipe: {
        Args: { p_equipe_id: string; p_fechamento_id: string }
        Returns: number
      }
      fn_rh_congelar_percentual: {
        Args: {
          p_lancamento_id: string
          p_meta: number
          p_percentual: number
          p_recebido: number
        }
        Returns: {
          atualizado_em: string
          celula_snapshot: string
          cracha_snapshot: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          devolucao_escopo: string | null
          dispensado: boolean
          dispensado_por: string | null
          dispensado_por_nome: string | null
          empresa_id: string
          enviado_em: string | null
          equipe_id_snapshot: string | null
          equipe_nome_snapshot: string | null
          fechamento_id: string
          id: string
          meta_snapshot: number | null
          motivo_devolucao: string | null
          motivo_dispensa: string | null
          nome_snapshot: string
          observacao: string | null
          operador_id: string
          percentual_snapshot: number | null
          preenchido_em: string | null
          preenchido_por: string | null
          preenchido_por_nome: string | null
          recebido_snapshot: number | null
          setor_id_snapshot: string
          setor_nome_snapshot: string
          status: string
          tipo_remuneracao_snapshot: string
          validado_em: string | null
          validado_por: string | null
          validado_por_nome: string | null
          valor: number | null
        }
        SetofOptions: {
          from: "*"
          to: "rh_lancamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_cracha_visivel: {
        Args: { p_empresa_id: string; p_operador_id: string }
        Returns: boolean
      }
      fn_rh_definir_prazo: {
        Args: { p_fechamento_id: string; p_motivo?: string; p_prazo: string }
        Returns: {
          aberto_em: string
          aberto_por: string | null
          aberto_por_nome: string | null
          atualizado_em: string
          competencia: string
          criado_em: string
          empresa_id: string
          finalizado_em: string | null
          finalizado_por: string | null
          finalizado_por_nome: string | null
          id: string
          mes_apuracao: string
          observacao: string | null
          prazo: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "rh_fechamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_devolver_equipe: {
        Args: { p_equipe_id: string; p_fechamento_id: string; p_motivo: string }
        Returns: number
      }
      fn_rh_devolver_operador: {
        Args: { p_lancamento_id: string; p_motivo: string }
        Returns: {
          atualizado_em: string
          celula_snapshot: string
          cracha_snapshot: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          devolucao_escopo: string | null
          dispensado: boolean
          dispensado_por: string | null
          dispensado_por_nome: string | null
          empresa_id: string
          enviado_em: string | null
          equipe_id_snapshot: string | null
          equipe_nome_snapshot: string | null
          fechamento_id: string
          id: string
          meta_snapshot: number | null
          motivo_devolucao: string | null
          motivo_dispensa: string | null
          nome_snapshot: string
          observacao: string | null
          operador_id: string
          percentual_snapshot: number | null
          preenchido_em: string | null
          preenchido_por: string | null
          preenchido_por_nome: string | null
          recebido_snapshot: number | null
          setor_id_snapshot: string
          setor_nome_snapshot: string
          status: string
          tipo_remuneracao_snapshot: string
          validado_em: string | null
          validado_por: string | null
          validado_por_nome: string | null
          valor: number | null
        }
        SetofOptions: {
          from: "*"
          to: "rh_lancamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_dispensar_operador: {
        Args: {
          p_dispensado: boolean
          p_lancamento_id: string
          p_motivo?: string
        }
        Returns: {
          atualizado_em: string
          celula_snapshot: string
          cracha_snapshot: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          devolucao_escopo: string | null
          dispensado: boolean
          dispensado_por: string | null
          dispensado_por_nome: string | null
          empresa_id: string
          enviado_em: string | null
          equipe_id_snapshot: string | null
          equipe_nome_snapshot: string | null
          fechamento_id: string
          id: string
          meta_snapshot: number | null
          motivo_devolucao: string | null
          motivo_dispensa: string | null
          nome_snapshot: string
          observacao: string | null
          operador_id: string
          percentual_snapshot: number | null
          preenchido_em: string | null
          preenchido_por: string | null
          preenchido_por_nome: string | null
          recebido_snapshot: number | null
          setor_id_snapshot: string
          setor_nome_snapshot: string
          status: string
          tipo_remuneracao_snapshot: string
          validado_em: string | null
          validado_por: string | null
          validado_por_nome: string | null
          valor: number | null
        }
        SetofOptions: {
          from: "*"
          to: "rh_lancamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_enviar_setor: {
        Args: { p_fechamento_id: string; p_setor_id: string }
        Returns: number
      }
      fn_rh_equipes_que_lidero: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_rh_evento: {
        Args: {
          p_descricao: string
          p_equipe_id?: string
          p_escopo: string
          p_fechamento_id: string
          p_lancamento_id: string
          p_motivo?: string
          p_setor_id?: string
          p_tipo: string
          p_valor_anterior?: number
          p_valor_novo?: number
        }
        Returns: undefined
      }
      fn_rh_exigir_aberto: {
        Args: { p_fechamento_id: string }
        Returns: {
          aberto_em: string
          aberto_por: string | null
          aberto_por_nome: string | null
          atualizado_em: string
          competencia: string
          criado_em: string
          empresa_id: string
          finalizado_em: string | null
          finalizado_por: string | null
          finalizado_por_nome: string | null
          id: string
          mes_apuracao: string
          observacao: string | null
          prazo: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "rh_fechamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_finalizar_competencia: {
        Args: { p_fechamento_id: string }
        Returns: {
          aberto_em: string
          aberto_por: string | null
          aberto_por_nome: string | null
          atualizado_em: string
          competencia: string
          criado_em: string
          empresa_id: string
          finalizado_em: string | null
          finalizado_por: string | null
          finalizado_por_nome: string | null
          id: string
          mes_apuracao: string
          observacao: string | null
          prazo: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "rh_fechamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_historico_mes: {
        Args: { p_empresas: string[]; p_mes: string }
        Returns: {
          ausencia_rotulo: string
          ausencia_tipo: string
          cargo: string
          cidade_de: string
          cidade_para: string
          dia: string
          empresa_id: string
          feito_por: string
          fim: string
          inicio: string
          pessoa_id: string
          pessoa_nome: string
          sentido: string
          setor_de_id: string
          setor_de_nome: string
          setor_para_id: string
          setor_para_nome: string
          tipo: string
          valor_de: string
          valor_para: string
        }[]
      }
      fn_rh_historico_mes_eventos: {
        Args: { p_empresas: string[]; p_mes: string }
        Returns: {
          ausencia_rotulo: string
          ausencia_tipo: string
          cargo: string
          cidade_de: string
          cidade_para: string
          dia: string
          empresa_id: string
          feito_por: string
          fim: string
          inicio: string
          pessoa_id: string
          pessoa_nome: string
          sentido: string
          setor_de_id: string
          setor_de_nome: string
          setor_para_id: string
          setor_para_nome: string
          tipo: string
          valor_de: string
          valor_para: string
        }[]
      }
      fn_rh_lancamento_visivel: {
        Args: { p_empresa_id: string; p_equipe_id: string; p_setor_id: string }
        Returns: boolean
      }
      fn_rh_notificar: {
        Args: {
          p_empresa_id: string
          p_mensagem: string
          p_rota: string
          p_titulo: string
          p_usuario_id: string
        }
        Returns: undefined
      }
      fn_rh_pode: { Args: { p_chave: string }; Returns: boolean }
      fn_rh_reabrir_competencia: {
        Args: { p_fechamento_id: string; p_motivo: string }
        Returns: {
          aberto_em: string
          aberto_por: string | null
          aberto_por_nome: string | null
          atualizado_em: string
          competencia: string
          criado_em: string
          empresa_id: string
          finalizado_em: string | null
          finalizado_por: string | null
          finalizado_por_nome: string | null
          id: string
          mes_apuracao: string
          observacao: string | null
          prazo: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "rh_fechamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_salvar_cracha: {
        Args: { p_cracha: string; p_empresa_id: string; p_operador_id: string }
        Returns: {
          atualizado_em: string
          atualizado_por: string | null
          atualizado_por_nome: string | null
          cracha: string | null
          criado_em: string
          empresa_id: string
          id: string
          operador_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rh_dados_operadores"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_salvar_lancamento: {
        Args: {
          p_lancamento_id: string
          p_observacao?: string
          p_valor: number
        }
        Returns: {
          atualizado_em: string
          celula_snapshot: string
          cracha_snapshot: string | null
          criado_em: string
          decidido_em: string | null
          decidido_por: string | null
          decidido_por_nome: string | null
          devolucao_escopo: string | null
          dispensado: boolean
          dispensado_por: string | null
          dispensado_por_nome: string | null
          empresa_id: string
          enviado_em: string | null
          equipe_id_snapshot: string | null
          equipe_nome_snapshot: string | null
          fechamento_id: string
          id: string
          meta_snapshot: number | null
          motivo_devolucao: string | null
          motivo_dispensa: string | null
          nome_snapshot: string
          observacao: string | null
          operador_id: string
          percentual_snapshot: number | null
          preenchido_em: string | null
          preenchido_por: string | null
          preenchido_por_nome: string | null
          recebido_snapshot: number | null
          setor_id_snapshot: string
          setor_nome_snapshot: string
          status: string
          tipo_remuneracao_snapshot: string
          validado_em: string | null
          validado_por: string | null
          validado_por_nome: string | null
          valor: number | null
        }
        SetofOptions: {
          from: "*"
          to: "rh_lancamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_rh_validar_equipe: {
        Args: { p_equipe_id: string; p_fechamento_id: string }
        Returns: number
      }
      fn_senha_inicial_expirar: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_senha_inicial_liberar: {
        Args: { p_liberar?: boolean }
        Returns: string
      }
      fn_senha_inicial_painel: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_senha_pedido_cancelar: { Args: { p_pedido: string }; Returns: Json }
      fn_senha_pedido_concluir: {
        Args: { p_pedido: string; p_por: string; p_senha: string }
        Returns: Json
      }
      fn_senha_pedido_falhou: {
        Args: { p_erro: string; p_pedido: string }
        Returns: undefined
      }
      fn_senha_pedido_recusar: {
        Args: { p_motivo?: string; p_pedido: string }
        Returns: Json
      }
      fn_senha_pedido_repetir: { Args: { p_pedido: string }; Returns: Json }
      fn_senha_pedido_reservar: { Args: { p_pedido: string }; Returns: Json }
      fn_senha_pedidos_abertos: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_senha_pedidos_expirar: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_senha_pedidos_listar: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_senha_pedir: {
        Args: { p_alvo: string; p_motivo?: string }
        Returns: Json
      }
      fn_senha_pode_ser_pedido: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["perfis"]["Row"],
            Database["public"]["Tables"]["perfis"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      fn_senha_posso_pedir: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_senha_troca_concluida: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_set_setor_foto: {
        Args: { p_campo?: string; p_foto_url: string; p_setor_id: string }
        Returns: boolean
      }
      fn_setor_das_permissoes: {
        Args: { p_perfil: string; p_setor: string }
        Returns: string
      }
      fn_setor_definir_codigo_erp: {
        Args: { p_codigo: string; p_setor_id: string }
        Returns: {
          carteira: string
          codigo_erp: string
          desvinculou: string
          setor_id: string
          vinculou: boolean
        }[]
      }
      fn_setor_excluir: { Args: { p_setor_id: string }; Returns: undefined }
      fn_setor_impedimentos_exclusao: {
        Args: { p_setor_id: string }
        Returns: {
          motivo: string
          quantidade: number
        }[]
      }
      fn_setor_tipo_rotulo: { Args: { p_tipo: string }; Returns: string }
      fn_setores_codigos_erp: {
        Args: { p_empresa_id: string }
        Returns: {
          ativo: boolean
          carteira: string
          carteira_ok: boolean
          codigo_erp: string
          setor_id: string
          setor_nome: string
        }[]
      }
      fn_setores_do_mes: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          alternativo: boolean
          ativo: boolean
          atualizado_em: string
          cidade_id: string | null
          codigo_erp: string | null
          codigos_erp_extras: string[]
          criado_em: string
          descricao: string | null
          empresa_id: string
          excluido_em: string | null
          foto_receptivo_url: string | null
          foto_url: string | null
          id: string
          nome: string
          regra: string | null
          tipo: string
        }[]
        SetofOptions: {
          from: "*"
          to: "setores"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_setores_do_operador: {
        Args: { p_operador: string }
        Returns: string[]
      }
      fn_setores_do_operador_no_mes: {
        Args: { p_empresa_id: string; p_mes: string; p_perfil: string }
        Returns: string[]
      }
      fn_setores_excluidos: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_sincronizar_cartoes_pagos: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: number
      }
      fn_sirene_apagar: { Args: { p_id: string }; Returns: undefined }
      fn_sirene_e_para_mim: {
        Args: { p_equipe_ids: string[]; p_setor_ids: string[] }
        Returns: boolean
      }
      fn_sirene_ler: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_sirene_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_sirene_salvar: {
        Args: {
          p_ativo: boolean
          p_cor: string
          p_descricao: string
          p_dias: number[]
          p_duracao_s: number
          p_equipe_ids: string[]
          p_hora: string
          p_id: string
          p_setor_ids: string[]
          p_volume: number
        }
        Returns: string
      }
      fn_sirene_tocar: {
        Args: {
          p_cor: string
          p_duracao_s: number
          p_equipe_ids: string[]
          p_setor_ids: string[]
          p_volume: number
        }
        Returns: Json
      }
      fn_situacao_operador: { Args: { p_operador_id: string }; Returns: string }
      fn_super_admin_permissoes_completas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_sync_par_vinculo: {
        Args: {
          p_acordo_id: string
          p_nome_cliente: string
          p_parcelas?: number
          p_status?: string
          p_tipo: string
          p_valor: number
          p_vencimento: string
          p_whatsapp?: string
        }
        Returns: undefined
      }
      fn_texto_censurado_cpf: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_texto_tem_cpf: { Args: { p_texto: string }; Returns: boolean }
      fn_ticket_excluir: { Args: { p_ticket: string }; Returns: Json }
      fn_ticket_nome_do_autor: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      fn_ticket_notificar: {
        Args: {
          p_destinos: string[]
          p_empresa_id: string
          p_mensagem: string
          p_ticket_id: string
          p_titulo: string
        }
        Returns: undefined
      }
      fn_ticket_participante_remover: {
        Args: { p_perfil: string; p_ticket: string }
        Returns: boolean
      }
      fn_ticket_participantes_adicionar: {
        Args: { p_perfis: string[]; p_ticket: string }
        Returns: number
      }
      fn_ticket_participantes_ids: {
        Args: { p_ticket: string }
        Returns: string[]
      }
      fn_ticket_pode_abrir: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_ticket_pode_atender: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_ticket_rotulo_status: { Args: { p_status: string }; Returns: string }
      fn_ticket_visivel:
        | {
            Args: {
              p_aberto_por: string
              p_empresa_id: string
              p_setor_id: string
            }
            Returns: boolean
          }
        | {
            Args: {
              p_aberto_por: string
              p_empresa_id: string
              p_setor_id: string
              p_ticket_id: string
            }
            Returns: boolean
          }
      fn_tornar_direto: { Args: { p_acordo_id: string }; Returns: Json }
      fn_tornar_direto_alvo: {
        Args: { p_extra_id: string }
        Returns: {
          campo: string
          direto_id: string
          dono_id: string
          dono_nome: string
          valor: string
        }[]
      }
      fn_tornar_direto_decidir: {
        Args: { p_aprovar: boolean; p_id: string; p_motivo?: string }
        Returns: Json
      }
      fn_tornar_direto_executar: {
        Args: {
          p_autorizador_id: string
          p_autorizador_nome: string
          p_extra_id: string
          p_origem: string
        }
        Returns: Json
      }
      fn_tornar_direto_previa: { Args: { p_acordo_id: string }; Returns: Json }
      fn_tornar_extra: { Args: { p_acordo_id: string }; Returns: Json }
      fn_transferencia_desfazer: {
        Args: { p_transferencia_id: string }
        Returns: Json
      }
      fn_transferencia_item_concluir: {
        Args: { p_item: string; p_levou: boolean; p_transferencia_id: string }
        Returns: Json
      }
      fn_transferencia_item_falhou: {
        Args: { p_erro: string; p_item: string }
        Returns: Json
      }
      fn_transferencia_item_reservar: {
        Args: { p_item: string }
        Returns: Json
      }
      fn_transferencia_itens_recusar: {
        Args: { p_itens: string[]; p_motivo?: string }
        Returns: Json
      }
      fn_transferencia_meus_setores: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_transferencia_mover_empresa: {
        Args: { p_empresa_id: string; p_perfil_id: string; p_setor_id: string }
        Returns: Json
      }
      fn_transferencia_pedido_cancelar: {
        Args: { p_pedido: string }
        Returns: Json
      }
      fn_transferencia_pedido_fechar_se_acabou: {
        Args: { p_pedido: string }
        Returns: undefined
      }
      fn_transferencia_pedidos_listar: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_transferencia_pedir: {
        Args: {
          p_destino: string
          p_direcao: string
          p_levar?: boolean
          p_motivo?: string
          p_origem: string
          p_pessoas: string[]
        }
        Returns: Json
      }
      fn_transferencia_pessoas_do_setor: {
        Args: { p_setor_id: string }
        Returns: Json
      }
      fn_transferencia_pode_ser_pedido: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["perfis"]["Row"],
            Database["public"]["Tables"]["perfis"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      fn_transferencia_posso_pedir: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_transferencia_sai_da_lideranca: {
        Args: { p_perfil: string; p_setor_origem: string }
        Returns: Json
      }
      fn_transferencia_setores: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_transferir_acordo_nr: {
        Args: {
          p_acordo_id: string
          p_motivo?: string
          p_novo_operador_id?: string
        }
        Returns: Json
      }
      fn_tv_alerta_disparar: {
        Args: {
          p_duracao_s?: number
          p_mensagem?: string
          p_midia_url?: string
          p_setor_id: string
          p_som_url?: string
          p_titulo: string
        }
        Returns: {
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          duracao_s: number
          empresa_id: string
          id: string
          mensagem: string | null
          midia_url: string | null
          setor_id: string
          som_url: string | null
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "tv_alertas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_tv_alvo_no_meu_alcance: {
        Args: { p_equipe: string; p_setor: string }
        Returns: boolean
      }
      fn_tv_alvos: {
        Args: { p_empresa_id: string }
        Returns: {
          equipe_id: string
          equipe_nome: string
          regra: string
          setor_id: string
          setor_nome: string
        }[]
      }
      fn_tv_bingo: {
        Args: { p_tique?: boolean; p_token: string }
        Returns: Json
      }
      fn_tv_bingo_encerrar: {
        Args: { p_sorteio_id: string; p_vencedor: string }
        Returns: {
          config: NonNullable<Json>
          criado_em: string
          criado_por: string | null
          empresa_id: string
          estado: string
          girado_em: string | null
          girado_por: string | null
          girado_por_nome: string | null
          id: string
          participantes: NonNullable<Json>
          resultado: NonNullable<Json>
          setor_id: string
          tipo: string
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "tv_sorteios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_tv_bingo_sortear: {
        Args: { p_ate?: number; p_sorteio_id: string }
        Returns: {
          config: NonNullable<Json>
          criado_em: string
          criado_por: string | null
          empresa_id: string
          estado: string
          girado_em: string | null
          girado_por: string | null
          girado_por_nome: string | null
          id: string
          participantes: NonNullable<Json>
          resultado: NonNullable<Json>
          setor_id: string
          tipo: string
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "tv_sorteios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_tv_conectar: {
        Args: { p_codigo: string; p_nome: string; p_painel_id: string }
        Returns: Json
      }
      fn_tv_conexao_nova: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_tv_cortar: {
        Args: { p_cena_id: string; p_tela_id: string }
        Returns: {
          atualizado_em: string
          atualizado_por: string | null
          cena_id: string | null
          tela_id: string
        }
        SetofOptions: {
          from: "*"
          to: "tv_estado"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_tv_desconectar: { Args: { p_conexao_id: string }; Returns: boolean }
      fn_tv_meta_da_equipe: {
        Args: { p_empresa: string; p_equipe: string; p_mes: string }
        Returns: number
      }
      fn_tv_metricas_setor: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id: string }
        Returns: Json
      }
      fn_tv_numeros: {
        Args: { p_equipe: string; p_setor: string }
        Returns: Json
      }
      fn_tv_numeros_calcular: {
        Args: { p_equipe: string; p_setor: string }
        Returns: Json
      }
      fn_tv_paineis_mes_congelar: { Args: { p_mes: string }; Returns: number }
      fn_tv_palco: {
        Args: { p_cena_id?: string; p_slug: string }
        Returns: Json
      }
      fn_tv_previa: { Args: { p_painel_id: string }; Returns: Json }
      fn_tv_rotacao: {
        Args: { p_ativa: boolean; p_tela_id: string }
        Returns: boolean
      }
      fn_tv_sair: { Args: { p_token: string }; Returns: undefined }
      fn_tv_sinal_vida: { Args: { p_slug: string }; Returns: undefined }
      fn_tv_sorteio_criar:
        | {
            Args: {
              p_participantes?: Json
              p_setor_id: string
              p_tipo: string
              p_titulo: string
            }
            Returns: {
              config: NonNullable<Json>
              criado_em: string
              criado_por: string | null
              empresa_id: string
              estado: string
              girado_em: string | null
              girado_por: string | null
              girado_por_nome: string | null
              id: string
              participantes: NonNullable<Json>
              resultado: NonNullable<Json>
              setor_id: string
              tipo: string
              titulo: string
            }
            SetofOptions: {
              from: "*"
              to: "tv_sorteios"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_config?: Json
              p_participantes?: Json
              p_setor_id: string
              p_tipo: string
              p_titulo: string
            }
            Returns: {
              config: NonNullable<Json>
              criado_em: string
              criado_por: string | null
              empresa_id: string
              estado: string
              girado_em: string | null
              girado_por: string | null
              girado_por_nome: string | null
              id: string
              participantes: NonNullable<Json>
              resultado: NonNullable<Json>
              setor_id: string
              tipo: string
              titulo: string
            }
            SetofOptions: {
              from: "*"
              to: "tv_sorteios"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      fn_tv_sorteio_girar: {
        Args: { p_sorteio_id: string }
        Returns: {
          config: NonNullable<Json>
          criado_em: string
          criado_por: string | null
          empresa_id: string
          estado: string
          girado_em: string | null
          girado_por: string | null
          girado_por_nome: string | null
          id: string
          participantes: NonNullable<Json>
          resultado: NonNullable<Json>
          setor_id: string
          tipo: string
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "tv_sorteios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_tv_sorteio_reiniciar: {
        Args: { p_sorteio_id: string }
        Returns: {
          config: NonNullable<Json>
          criado_em: string
          criado_por: string | null
          empresa_id: string
          estado: string
          girado_em: string | null
          girado_por: string | null
          girado_por_nome: string | null
          id: string
          participantes: NonNullable<Json>
          resultado: NonNullable<Json>
          setor_id: string
          tipo: string
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "tv_sorteios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_tv_ver: { Args: { p_token: string }; Returns: Json }
      fn_tv_versao: { Args: { p_token: string }; Returns: Json }
      fn_user_acesso_multiempresa: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_user_empresa_id: { Args: Record<PropertyKey, never>; Returns: string }
      fn_user_empresa_is_bookplay: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_user_empresa_is_pagueplay: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_user_empresas_liberadas: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_user_equipes: { Args: Record<PropertyKey, never>; Returns: string[] }
      fn_user_escopo: { Args: { p_aba: string }; Returns: number }
      fn_user_escopo_acordos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_user_escopo_analitico: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_user_escopo_perfis: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_user_escopos_por_aba: {
        Args: Record<PropertyKey, never>
        Returns: {
          aba: string
          escopo: number
        }[]
      }
      fn_user_has_any_role: { Args: { roles: string[] }; Returns: boolean }
      fn_user_is_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_user_perfil: { Args: Record<PropertyKey, never>; Returns: string }
      fn_user_setor_id: { Args: Record<PropertyKey, never>; Returns: string }
      fn_user_tem: { Args: { p_chave: string }; Returns: boolean }
      fn_uso_adocao_tela: {
        Args: {
          p_ate: string
          p_cargo?: string
          p_desde: string
          p_empresa_id: string
          p_equipe_id?: string
          p_setor_id?: string
          p_tela?: string
        }
        Returns: {
          aberturas: number
          cargo: string
          empresa_id: string
          empresa_nome: string
          equipe_nome: string
          nome: string
          segundos: number
          setor_nome: string
          ultimo_em: string
          usuario_id: string
        }[]
      }
      fn_uso_atencao_ignorar: {
        Args: {
          p_comentario: string
          p_empresa_id: string
          p_operador_id: string
        }
        Returns: string
      }
      fn_uso_detalhe_pessoa: {
        Args: { p_ate: string; p_desde: string; p_usuario_id: string }
        Returns: {
          aberturas: number
          dias: number
          primeiro_em: string
          segundos: number
          tela: string
          ultimo_em: string
        }[]
      }
      fn_uso_detalhe_pessoa_dias: {
        Args: { p_ate: string; p_desde: string; p_usuario_id: string }
        Returns: {
          aberturas: number
          dia: string
          segundos: number
        }[]
      }
      fn_uso_expurgar: { Args: { p_dias?: number }; Returns: number }
      fn_uso_perfil_pessoa: {
        Args: { p_ate: string; p_desde: string; p_usuario_id: string }
        Returns: Json
      }
      fn_uso_pontos_de_atencao: {
        Args: { p_empresa_id: string }
        Returns: {
          dias_sem_uso: number
          equipe_nome: string
          foto_url: string
          ignorado_comentario: string
          ignorado_em: string
          ignorado_por_nome: string
          limite: number
          menor_aprendiz: boolean
          nome: string
          operador_id: string
          setor_nome: string
          ultimo_uso: string
        }[]
      }
      fn_uso_por_dia: {
        Args: {
          p_ate: string
          p_cargo?: string
          p_desde: string
          p_empresa_id: string
          p_equipe_id?: string
          p_setor_id?: string
        }
        Returns: {
          aberturas: number
          dia: string
          pessoas: number
          segundos: number
        }[]
      }
      fn_uso_por_pessoa: {
        Args: {
          p_ate: string
          p_cargo?: string
          p_desde: string
          p_empresa_id: string
          p_equipe_id?: string
          p_setor_id?: string
        }
        Returns: {
          aberturas: number
          cargo: string
          dias_ativos: number
          empresa_id: string
          empresa_nome: string
          empresas: string[]
          equipe_nome: string
          nome: string
          segundos: number
          setor_nome: string
          telas_usadas: number
          ultimo_em: string
          usuario_id: string
        }[]
      }
      fn_uso_por_tela: {
        Args: {
          p_ate: string
          p_cargo?: string
          p_desde: string
          p_empresa_id: string
          p_equipe_id?: string
          p_setor_id?: string
        }
        Returns: {
          aberturas: number
          pessoas: number
          segundos: number
          tela: string
        }[]
      }
      fn_uso_registrar: {
        Args: { p_abertura?: boolean; p_segundos?: number; p_tela: string }
        Returns: undefined
      }
      fn_uso_registrar_sessao: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_uso_sem_acesso: {
        Args: {
          p_ate: string
          p_cargo?: string
          p_desde: string
          p_empresa_id: string
          p_equipe_id?: string
          p_setor_id?: string
        }
        Returns: {
          cargo: string
          criado_em: string
          empresa_id: string
          empresa_nome: string
          equipe_nome: string
          nome: string
          setor_nome: string
          situacao: string
          ultimo_em: string
          usuario: string
          usuario_id: string
        }[]
      }
      fn_usuario_historico_em_mes_fechado: {
        Args: { p_user_id: string }
        Returns: string
      }
      fn_usuarios_afastamentos: {
        Args: { p_empresa_id: string; p_operador_id?: string }
        Returns: {
          criado_em: string
          criado_por_nome: string
          fim: string
          fora_das_contas: boolean
          id: string
          inicio: string
          observacao: string
          operador_id: string
          rotulo: string
          tipo: string
        }[]
      }
      fn_usuarios_afastamentos_diario: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_usuarios_afastar: {
        Args: {
          p_empresa_id: string
          p_fim: string
          p_fora_das_contas: boolean
          p_inicio: string
          p_observacao: string
          p_operador_id: string
          p_tipo: string
        }
        Returns: string
      }
      fn_usuarios_ajustar_situacao: {
        Args: {
          p_antes_fim: string
          p_antes_inicio: string
          p_antes_tipo: string
          p_operador_id: string
        }
        Returns: undefined
      }
      fn_usuarios_alcancados: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      fn_usuarios_encerrar_afastamento: {
        Args: { p_id: string }
        Returns: string
      }
      fn_usuarios_pode_situacao: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_vale_show_abrir: {
        Args: {
          p_extras?: string[]
          p_plateia: string[]
          p_refazer?: boolean
          p_setor: string
        }
        Returns: Json
      }
      fn_vale_show_avisar: { Args: { p_show: number }; Returns: undefined }
      fn_vale_show_comecar: { Args: { p_show: number }; Returns: Json }
      fn_vale_show_encerrar: { Args: { p_show: number }; Returns: Json }
      fn_vale_show_json: { Args: { p_show: number }; Returns: Json }
      fn_vale_show_meu: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_vale_show_pool: {
        Args: { p_show: number }
        Returns: {
          chances: number
          cupons: number
          extra: boolean
          foto: string
          nome: string
          perfil_id: string
        }[]
      }
      fn_vale_show_revelar: { Args: { p_show: number }; Returns: Json }
      fn_venda_confirmar: {
        Args: {
          p_assinado: boolean
          p_data_confirmacao: string
          p_id: string
          p_motivo: string
          p_situacao: string
          p_valor_recebido: number
        }
        Returns: string
      }
      fn_venda_excluir: {
        Args: { p_id: string; p_motivo: string }
        Returns: string
      }
      fn_venda_restaurar: { Args: { p_lixeira_id: string }; Returns: string }
      fn_venda_salvar: {
        Args: {
          p_cliente: string
          p_data_venda: string
          p_empresa_id: string
          p_forma_pagamento: string
          p_id: string
          p_nr_documento: string
          p_operador_id: string
          p_uf: string
          p_valor_entrada: number
          p_valor_total: number
        }
        Returns: string
      }
      fn_vendas_alcanca: {
        Args: {
          p_empresa_id: string
          p_equipe_id: string
          p_operador_id: string
          p_setor_id: string
        }
        Returns: boolean
      }
      fn_vendas_calendario_salvar: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_feriados: string[]
          p_mes: number
          p_sabado_util: boolean
        }
        Returns: undefined
      }
      fn_vendas_conciliacao: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          classificacao: string
          geral_assinado: boolean
          geral_existe: boolean
          geral_situacao: string
          geral_valor: number
          nr_documento: string
          operador_nome: string
          previa_assinado: boolean
          previa_existe: boolean
          previa_situacao: string
          previa_valor: number
          venda_assinado: boolean
          venda_conta: boolean
          venda_existe: boolean
          venda_origem: string
          venda_situacao: string
          venda_valor: number
        }[]
      }
      fn_vendas_conciliacao_resumo: {
        Args: { p_empresa_id: string; p_mes: string }
        Returns: {
          classificacao: string
          linhas: number
          valor: number
        }[]
      }
      fn_vendas_dia_util: {
        Args: { p_dia: string; p_empresa_id: string }
        Returns: boolean
      }
      fn_vendas_equipe_que_credita: {
        Args: { p_perfil_id: string }
        Returns: string
      }
      fn_vendas_fechamento_do_setor: {
        Args: { p_empresa_id: string; p_mes: string; p_setor_id: string }
        Returns: {
          chave: string
          escopo: string
          linhas: number
          linhas_na_regua: number
          rotulo: string
          valor: number
          valor_na_regua: number
        }[]
      }
      fn_vendas_franquia_resolver: {
        Args: { p_codigo: string; p_empresa_id: string; p_nome: string }
        Returns: string
      }
      fn_vendas_franquia_vincular: {
        Args: {
          p_estado: string
          p_id: string
          p_observacao: string
          p_setor_id: string
        }
        Returns: string
      }
      fn_vendas_ia_cadastro: {
        Args: { p_empresa_id: string }
        Returns: {
          ate: string
          desde: string
          ia_id: string
          ia_nome: string
          ia_situacao: string
          ia_usuario: string
          operador_id: string
          operador_nome: string
          setor_nome: string
          tipo_id: string
          tipo_nome: string
          vinculo_id: string
        }[]
      }
      fn_vendas_ia_credito: {
        Args: { p_data: string; p_ia_id: string }
        Returns: string
      }
      fn_vendas_ia_definir_tipo: {
        Args: { p_ia_id: string; p_tipo_id: string }
        Returns: undefined
      }
      fn_vendas_ia_tipo_criar: {
        Args: { p_empresa_id: string; p_nome: string }
        Returns: string
      }
      fn_vendas_ia_vincular: {
        Args: { p_desde: string; p_ia_id: string; p_operador_id: string }
        Returns: undefined
      }
      fn_vendas_ias_alcanca_pessoa: {
        Args: { p_perfil_id: string }
        Returns: boolean
      }
      fn_vendas_ias_alcanca_setor: {
        Args: { p_setor_id: string }
        Returns: boolean
      }
      fn_vendas_ias_da_aba: {
        Args: { p_empresa_id: string }
        Returns: {
          ate: string
          desde: string
          ia_id: string
          ia_nome: string
          ia_situacao: string
          ia_usuario: string
          operador_id: string
          operador_nome: string
          setor_id: string
          setor_nome: string
          tipo_id: string
          tipo_nome: string
          vinculo_id: string
        }[]
      }
      fn_vendas_lote_abrir: {
        Args: {
          p_arquivo_hash: string
          p_arquivo_nome: string
          p_empresa_id: string
          p_mes: string
          p_origem: string
        }
        Returns: string
      }
      fn_vendas_lote_descartar: {
        Args: { p_lote_id: string; p_motivo: string }
        Returns: undefined
      }
      fn_vendas_lote_linhas: {
        Args: { p_linhas: Json; p_lote_id: string }
        Returns: number
      }
      fn_vendas_lote_promover: {
        Args: { p_lote_id: string }
        Returns: {
          franquias_novas: number
          linhas_do_lote: number
        }[]
      }
      fn_vendas_meta_salvar: {
        Args: {
          p_ano: number
          p_empresa_id: string
          p_mes: number
          p_quantidade: number
          p_referencia_id: string
          p_regua: string
          p_tipo: string
          p_valor: number
        }
        Returns: string
      }
      fn_vendas_metas_do_mes: {
        Args: { p_ano: number; p_empresa_id: string; p_mes: number }
        Returns: {
          nome: string
          quantidade: number
          referencia_id: string
          regua: string
          setor_id: string
          setor_nome: string
          tipo: string
          valor: number
        }[]
      }
      fn_vendas_metas_individuais_do_mes: {
        Args: { p_ano: number; p_empresa_id: string; p_mes: number }
        Returns: {
          equipe_id: string
          nome: string
          perfil_id: string
          quantidade: number
          regua: string
          setor_id: string
          valor: number
        }[]
      }
      fn_vendas_nr_no_relatorio: {
        Args: { p_empresa_id: string; p_nr: string }
        Returns: boolean
      }
      fn_vendas_perfil_do_login: {
        Args: { p_empresa_id: string; p_login: string }
        Returns: string
      }
      fn_vendas_placar_pessoas: {
        Args: { p_empresa_id: string; p_mes?: string }
        Returns: {
          cargo: string
          dias_abatidos: number
          dias_uteis_do_mes: number
          equipe_id: string
          equipe_nome: string
          foto_url: string
          id: string
          nome: string
          robo: boolean
          setor_id: string
          setor_nome: string
          situacao: string
        }[]
      }
      fn_vendas_prazo_arquivar: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_vendas_prazo_excluir: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_vendas_prazo_marcar: {
        Args: { p_empresa_id?: string }
        Returns: {
          desmarcadas: number
          marcadas: number
        }[]
      }
      fn_vendas_prazo_rodar: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_vendas_projecao_previa: {
        Args: { p_lote_id: string }
        Returns: {
          a_atualizar: number
          a_criar: number
          a_reverter: number
          com_dono: number
          divergencia_setor: number
          divergencia_valor: number
          franquia_ignorada: number
          logins_sem_vinculo: string[]
          preservadas: number
          reverter_valor: number
          sem_franquia: number
          sem_operador: number
          total_no_lote: number
        }[]
      }
      fn_vendas_projetar: {
        Args: { p_lote_id: string }
        Returns: {
          atualizadas: number
          criadas: number
          divergencia_setor: number
          franquia_ignorada: number
          ignorada_valor: number
          preservadas: number
          revertidas: number
          revertido_valor: number
          sem_dono: number
          sem_dono_valor: number
          sem_franquia: number
          sem_franquia_valor: number
        }[]
      }
      fn_vendas_sumidas_do_retrato: {
        Args: { p_lote_id: string }
        Returns: {
          data_confirmacao: string
          nr_documento: string
          operador_nome: string
          situacao: string
          valor_na_meta: number
          venda_id: string
        }[]
      }
      fn_vi_registrar_escolha: {
        Args: { p_escolha: string }
        Returns: undefined
      }
      fn_vincular_extra_ao_direto: {
        Args: {
          p_direto_id: string
          p_extra_op_id: string
          p_extra_op_nome: string
          p_instituicao: string
          p_nome_cliente: string
          p_nr_cliente: string
          p_parcelas?: number
          p_tipo: string
          p_valor: number
          p_vencimento: string
          p_whatsapp?: string
        }
        Returns: undefined
      }
      fn_vl_cedula_de: {
        Args: { p_eleitor: string; p_id: string }
        Returns: string[]
      }
      fn_vl_eh_diretoria: { Args: Record<PropertyKey, never>; Returns: boolean }
      fn_vl_eh_gerente: {
        Args: { p_participantes: string[] }
        Returns: boolean
      }
      fn_vl_empates: {
        Args: { p_id: string }
        Returns: {
          empatados: string[]
          pergunta_id: string
          votos: number
        }[]
      }
      fn_vl_montar: {
        Args: { p_contagem: boolean; p_envios: boolean; p_id: string }
        Returns: Json
      }
      fn_vl_pendentes: {
        Args: { p_id: string }
        Returns: {
          empate: boolean
          pergunta_id: string
          repetido: boolean
          vencedores: string[]
        }[]
      }
      fn_vl_registrar: {
        Args: { p_detalhe?: Json; p_evento: string; p_votacao: string }
        Returns: undefined
      }
      fn_vl_uuids: { Args: { p: Json }; Returns: string[] }
      fn_vo_montar: { Args: { p_eu: string; p_id: string }; Returns: Json }
      fn_votacao_lideranca_apuracao: { Args: { p_id: string }; Returns: Json }
      fn_votacao_lideranca_desempatar: {
        Args: { p_escolhido: string; p_id: string; p_pergunta: string }
        Returns: undefined
      }
      fn_votacao_lideranca_gravar: {
        Args: { p_dados: Json; p_id: string }
        Returns: string
      }
      fn_votacao_lideranca_liberar: {
        Args: { p_id: string }
        Returns: undefined
      }
      fn_votacao_lideranca_listar: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_votacao_lideranca_meus_resultados: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_votacao_lideranca_minha: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_votacao_lideranca_mudar: {
        Args: { p_acao: string; p_id: string }
        Returns: undefined
      }
      fn_votacao_lideranca_registro: { Args: { p_id: string }; Returns: Json }
      fn_votacao_lideranca_repetir: { Args: { p_id: string }; Returns: string }
      fn_votacao_lideranca_resultado: { Args: { p_id: string }; Returns: Json }
      fn_votacao_lideranca_salvar: {
        Args: {
          p_cargos: string[]
          p_id: string
          p_participantes: string[]
          p_perguntas: Json
          p_produto: string
          p_setor_ids: string[]
          p_titulo: string
        }
        Returns: string
      }
      fn_votacao_lideranca_votar: {
        Args: { p_comecou_em?: string; p_id: string; p_votos: Json }
        Returns: undefined
      }
      fn_votacao_opcoes_liberar: {
        Args: {
          p_eleitores: string[]
          p_opcoes: Json
          p_pergunta: string
          p_publico?: Json
          p_titulo: string
        }
        Returns: string
      }
      fn_votacao_opcoes_listar: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_votacao_opcoes_minhas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_votacao_opcoes_mudar: {
        Args: { p_acao: string; p_id: string }
        Returns: undefined
      }
      fn_votacao_opcoes_participacao: { Args: { p_id: string }; Returns: Json }
      fn_votacao_opcoes_resultados: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_votacao_opcoes_votar: {
        Args: { p_id: string; p_opcao: string }
        Returns: undefined
      }
      fn_wpp_chat_aberto: {
        Args: { p_solicitacao_id: string }
        Returns: boolean
      }
      fn_wpp_diretorio: {
        Args: Record<PropertyKey, never>
        Returns: {
          foto_url: string
          id: string
          nome: string
        }[]
      }
      fn_wpp_eh_responsavel: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      fn_wpp_marcar_nao_concluidos: {
        Args: { p_empresa_id: string }
        Returns: number
      }
      fn_wpp_pode_falar: {
        Args: { p_solicitacao_id: string }
        Returns: boolean
      }
      fn_wpp_pode_ver_solicitacao: {
        Args: { p_solicitacao_id: string }
        Returns: boolean
      }
      fn_wpp_tem_visao_geral: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
    }
    Enums: {
      perfil_usuario:
        | "operador"
        | "lider"
        | "administrador"
        | "super_admin"
        | "elite"
        | "gerencia"
        | "diretoria"
        | "ouvidoria"
      status_acordo:
        | "pendente"
        | "pago"
        | "verificar"
        | "vencido"
        | "cancelado"
        | "em_acompanhamento"
      tipo_acordo: "boleto" | "pix" | "cartao"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      perfil_usuario: [
        "operador",
        "lider",
        "administrador",
        "super_admin",
        "elite",
        "gerencia",
        "diretoria",
        "ouvidoria",
      ],
      status_acordo: [
        "pendente",
        "pago",
        "verificar",
        "vencido",
        "cancelado",
        "em_acompanhamento",
      ],
      tipo_acordo: ["boleto", "pix", "cartao"],
    },
  },
} as const
