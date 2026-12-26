export function hojeISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}
export function inicioSemana(d = new Date()) {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const dia = (x.getDay() + 6) % 7; // segunda = 0
  x.setDate(x.getDate() - dia);
  return x;
}
export function fmtMin(min: number) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m}min`;
}
export function fmtData(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
export const TIPOS: Record<string, string> = { aula: "Aula", leitura: "Leitura / lei seca", questoes: "Questões", revisao: "Revisão", simulado: "Simulado", outro: "Outro" };
export const STATUS: Record<string, string> = { nao_iniciado: "Não iniciado", em_andamento: "Em andamento", estudado: "Estudado", dominado: "Dominado" };
export const MOTIVOS: Record<string, string> = { falta_conteudo: "Não sabia o conteúdo", desatencao: "Desatenção", interpretacao: "Interpretação", pegadinha: "Pegadinha / literalidade", chute: "Chute", outro: "Outro" };
export const agoraMs = () => Date.now();
