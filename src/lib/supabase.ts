import { createBrowserClient } from "@supabase/ssr";

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);

export type Materia = { id: string; nome: string; peso: number; minutos_semana: number; cor: string | null; ativo: boolean };
export type Topico = { id: string; materia_id: string; titulo: string; fonte: string | null; status: string; primeiro_estudo: string | null };
export type Sessao = { id: string; materia_id: string | null; topico_id: string | null; tipo: string; inicio: string; minutos_liquidos: number; questoes_feitas: number | null; questoes_certas: number | null; nota: string | null };
export type Revisao = { id: string; topico_id: string; etapa: number; data_prevista: string; feita_em: string | null };
export type Erro = { id: string; materia_id: string | null; enunciado: string; resposta_certa: string | null; motivo: string | null; banca: string | null; revisar_em: string | null; resolvido: boolean; created_at: string };
export type Config = { user_id: string; meta_min_semana: number; intervalos_revisao: number[]; data_prova: string | null; concurso_alvo: string | null; velocidade_video?: number };
export type Questao = { id: string; user_id?: string | null; cei_id?: string | null; materia?: string | null; assunto?: string | null; url?: string | null; materia_id: string | null; banca: string | null; concurso: string | null; ano: number | null; tipo: "multipla" | "certo_errado"; enunciado: string; alternativas: string[]; gabarito: string; comentario: string | null; anulada: boolean };
export type Resposta = { id: string; questao_id: string; resposta: string; correta: boolean; segundos: number | null; created_at: string; tentativa_id?: string | null };
export type Simulado = { id: string; user_id: string | null; cei_id: string | null; nome: string; banca: string | null; concurso: string | null; ano: number | null; duracao_min: number | null; url: string | null; created_at: string };
export type Tentativa = { id: string; simulado_id: string | null; tipo: "treino" | "simulado"; titulo: string | null; iniciada_em: string; finalizada_em: string | null; segundos: number | null; total: number; certas: number; erradas: number; em_branco: number };
export type CeiCurso = { id: string; trilha: string; nome: string; materia: string | null; url: string | null; onda: number | null; ordem_plano: number | null; em_regravacao?: boolean; prioridade?: number | null };
export type CeiAula = { id: string; curso_id: string; ordem: number; titulo: string; duracao_min: number | null; url: string | null; materiais: { titulo: string; url: string }[] };
export type CeiFeita = { aula_id: string; concluida_em: string };
