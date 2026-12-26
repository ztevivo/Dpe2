// Formato de importação em texto (um bloco por questão):
// ### FCC | DPE-SP 2023 | Direito Penal
// Enunciado...
// A) ...  (até E)       — ou nenhuma alternativa para certo/errado
// Gabarito: C
// Comentário: ... (opcional)
export type QuestaoNova = { banca: string | null; concurso: string | null; ano: number | null; materia: string | null; tipo: "multipla" | "certo_errado"; enunciado: string; alternativas: string[]; gabarito: string; comentario: string | null };

export function parseQuestoes(texto: string): { questoes: QuestaoNova[]; erros: string[] } {
  const blocos = texto.split(/^###/m).map((b) => b.trim()).filter(Boolean);
  const questoes: QuestaoNova[] = []; const erros: string[] = [];
  blocos.forEach((b, i) => {
    const linhas = b.split("\n");
    const [banca, concurso, materia] = (linhas.shift() ?? "").split("|").map((s) => s.trim() || null);
    const alts: string[] = []; const enun: string[] = []; let gabarito = ""; let comentario: string[] | null = null;
    for (const l of linhas) {
      const alt = l.match(/^\s*([A-E])[\).]\s+(.*)$/);
      const gab = l.match(/^\s*gabarito\s*:\s*(.+)$/i);
      const com = l.match(/^\s*coment[aá]rio\s*:\s*(.*)$/i);
      if (comentario) comentario.push(l);
      else if (gab) gabarito = gab[1].trim().toUpperCase();
      else if (com) comentario = [com[1]];
      else if (alt) alts.push(alt[2].trim());
      else if (alts.length && l.trim()) alts[alts.length - 1] += " " + l.trim();
      else enun.push(l);
    }
    const tipo = alts.length ? "multipla" : "certo_errado";
    const g = tipo === "certo_errado" ? (gabarito.startsWith("C") ? "C" : gabarito.startsWith("E") ? "E" : "") : gabarito.slice(0, 1);
    const enunciado = enun.join("\n").trim();
    if (!enunciado || !g || (tipo === "multipla" && !"ABCDE".slice(0, alts.length).includes(g))) { erros.push(`Questão ${i + 1}: falta enunciado ou gabarito válido.`); return; }
    const ano = concurso?.match(/(20\d\d)/)?.[1];
    questoes.push({ banca, concurso, ano: ano ? Number(ano) : null, materia, tipo, enunciado, alternativas: alts, gabarito: g, comentario: comentario?.join("\n").trim() || null });
  });
  return { questoes, erros };
}

export const EXEMPLO = `### FCC | DPE-SP 2023 | Institucional da Defensoria
Segundo a LC 80/1994, é prerrogativa do membro da Defensoria Pública:
A) ser intimado pessoalmente, com prazo em dobro.
B) ter vista dos autos apenas após o Ministério Público.
C) depender de mandato para atuar em juízo.
D) ...
E) ...
Gabarito: A
Comentário: Art. 128, I, da LC 80/94.

### Cebraspe | DPE-RN 2026 | Direitos Humanos
A Corte Interamericana admite o controle de convencionalidade de ofício pelos juízes internos.
Gabarito: C`;
