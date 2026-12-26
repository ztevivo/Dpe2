// Pesquisa de concursos de Defensoria 2021–2026 (levantamento de 16/12/2026).
// corte = menor nota de ampla concorrência que avançou, em % da nota máxima; regra = mínimo do edital.
export type Concurso = {
  orgao: string; ano: string; banca: string; status: "em_curso" | "encerrado";
  vagas?: number; inscritos?: number; corte?: number; corteTipo?: "real" | "estimado" | "regra";
  passaramObjetiva?: string; seguintes?: string; fontes: string;
};

export const CONCURSOS: Concurso[] = [
  { orgao: "DPE-SP", ano: "2026–27", banca: "FCC", status: "em_curso", vagas: 70, inscritos: 10750, corte: 50, corteTipo: "regra", passaramObjetiva: "até 132 na lista geral (regra)", seguintes: "até 66 na oral (regra)", fontes: "Estratégia" },
  { orgao: "DPE-RN", ano: "2026–27", banca: "Cebraspe", status: "em_curso", vagas: 10, passaramObjetiva: "400 primeiros (regra)", seguintes: "200 à oral (regra)", fontes: "MEGE" },
  { orgao: "DPE-RJ", ano: "2026", banca: "FGV", status: "em_curso", vagas: 35, inscritos: 7560, corte: 65.6, corteTipo: "real", fontes: "Qconcursos, Ceisc" },
  { orgao: "DPE-SC", ano: "2026", banca: "Fundatec", status: "encerrado", vagas: 14, inscritos: 1988, fontes: "Gran" },
  { orgao: "DPE-BA", ano: "2026", banca: "FCC", status: "em_curso", vagas: 25, corte: 60, corteTipo: "regra", passaramObjetiva: "240 primeiros (regra)", fontes: "Gran" },
  { orgao: "DPE-MA", ano: "2026", banca: "FCC", status: "em_curso", vagas: 22, inscritos: 4162, fontes: "Gran" },
  { orgao: "DPE-MT", ano: "2025–26", banca: "FCC", status: "encerrado", vagas: 30, corte: 60, corteTipo: "regra", passaramObjetiva: "200 primeiros (regra)", fontes: "Estratégia" },
  { orgao: "DPE-RS", ano: "2025", banca: "FCC", status: "encerrado", vagas: 20, inscritos: 2997, corte: 70, corteTipo: "real", passaramObjetiva: "289 (224 ampla)", seguintes: "104 na oral", fontes: "Gran, Edital 10/2025" },
  { orgao: "DPE-PE", ano: "2025", banca: "FGV", status: "encerrado", vagas: 20, inscritos: 7645, corte: 72, corteTipo: "real", passaramObjetiva: "312", seguintes: "120 à discursiva (regra)", fontes: "Gran, FGV" },
  { orgao: "DPE-AM", ano: "2025", banca: "FCC", status: "encerrado", vagas: 10, seguintes: "50 aprovados na oral", fontes: "Estratégia, Gran" },
  { orgao: "DPE-SC", ano: "2025", banca: "Fundatec", status: "encerrado", vagas: 15, inscritos: 3007, fontes: "Estratégia" },
  { orgao: "DPE-PR", ano: "2024", banca: "Não confirmada", status: "encerrado", fontes: "Gran" },
  { orgao: "DPE-RJ", ano: "2023", banca: "FGV", status: "encerrado", vagas: 26, corte: 71, corteTipo: "estimado", fontes: "FGV" },
  { orgao: "DPE-MG", ano: "2023", banca: "Fundep", status: "encerrado", vagas: 30, fontes: "Estratégia" },
  { orgao: "DPE-ES", ano: "2023", banca: "Cebraspe", status: "encerrado", vagas: 5, fontes: "MEGE" },
  { orgao: "DPE-SP", ano: "2022–23", banca: "FCC", status: "encerrado", vagas: 70, fontes: "Gran" },
  { orgao: "DPE-RO", ano: "2022–23", banca: "Cebraspe", status: "encerrado", vagas: 5, inscritos: 1228, corte: 60, corteTipo: "regra", fontes: "Estratégia" },
  { orgao: "DPE-CE", ano: "2022", banca: "FCC", status: "encerrado", vagas: 60, inscritos: 11950, corte: 69, corteTipo: "real", passaramObjetiva: "1.066 nomes nas listas (407 ampla)", fontes: "Gran, Edital 11/2022" },
  { orgao: "DPE-MS", ano: "2022", banca: "FGV", status: "encerrado", vagas: 7, inscritos: 3612, corte: 78, corteTipo: "estimado", fontes: "Gran, FGV" },
  { orgao: "DPE-PB", ano: "2022", banca: "Não confirmada", status: "encerrado", vagas: 20, corte: 50, corteTipo: "regra", fontes: "Estratégia" },
  { orgao: "DPE-SE", ano: "2021–22", banca: "Cebraspe", status: "encerrado", vagas: 6, fontes: "Gran" },
  { orgao: "DPE-PI", ano: "2021–22", banca: "Cebraspe", status: "encerrado", vagas: 5, seguintes: "mais de 60 aprovados no final", fontes: "Gran" },
  { orgao: "DPE-RS", ano: "2021–22", banca: "Cebraspe", status: "encerrado", corte: 58.5, corteTipo: "real", passaramObjetiva: "240 (202 ampla)", fontes: "Cebraspe" },
  { orgao: "DPE-GO", ano: "2021–22", banca: "FCC", status: "encerrado", vagas: 47, corte: 60, corteTipo: "regra", fontes: "Qconcursos" },
  { orgao: "DPE-PA", ano: "2021–22", banca: "Cebraspe", status: "encerrado", vagas: 10, inscritos: 4491, corte: 60, corteTipo: "regra", passaramObjetiva: "até 400 (regra)", fontes: "Gran" },
  { orgao: "DPE-BA", ano: "2021", banca: "FCC", status: "encerrado", vagas: 18, fontes: "Gran" },
  { orgao: "DPE-SC", ano: "2021", banca: "FCC", status: "encerrado", vagas: 4, fontes: "Gran" },
];

export type Banca = { nome: string; concursos: number; corteRecente: string; corteHistorico: string; formato: string; meta: number };
export const BANCAS: Banca[] = [
  { nome: "FCC", concursos: 11, corteRecente: "69,5%", corteHistorico: "70,4%", formato: "88 a 100 questões, 5 alternativas, por blocos", meta: 72 },
  { nome: "FGV", concursos: 4, corteRecente: "≈72%", corteHistorico: "sem dado", formato: "90 a 100 questões, por blocos", meta: 74 },
  { nome: "Cebraspe", concursos: 6, corteRecente: "58,5%", corteHistorico: "64,5%", formato: "Certo/errado; um erro anula um acerto", meta: 66 },
  { nome: "Fundatec", concursos: 2, corteRecente: "sem dado", corteHistorico: "sem dado", formato: "Múltipla escolha", meta: 70 },
  { nome: "Fundep", concursos: 1, corteRecente: "sem dado", corteHistorico: "60%", formato: "100 questões, 4 alternativas", meta: 65 },
];

export const FUNIL = [
  { nome: "DPE-RS 2025 (FCC)", inscritos: 2997, objetiva: 289, vagas: 20 },
  { nome: "DPE-PE 2025 (FGV)", inscritos: 7645, objetiva: 312, vagas: 20 },
  { nome: "DPE-CE 2022 (FCC)", inscritos: 11950, objetiva: 1066, vagas: 60 },
  { nome: "DPE-PA 2021 (Cebraspe)", inscritos: 4491, objetiva: 400, vagas: 10 },
  { nome: "DPE-SP 2026 (FCC)", inscritos: 10750, objetiva: 236, vagas: 70 },
];

export const DOC_PESQUISA = "https://claude.ai/artifact/5Su58yKgSCkzBBRjYePh9G";

export function bancaDoAlvo(alvo?: string | null) {
  const c = CONCURSOS.find((x) => `${x.orgao} ${x.ano}` === alvo);
  return c ? BANCAS.find((b) => b.nome === c.banca) ?? null : null;
}
