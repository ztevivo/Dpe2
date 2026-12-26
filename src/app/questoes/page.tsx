"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase, type Questao } from "@/lib/supabase";
import { opcoesDe, nomeMateria, mandarParaCaderno, todasPaginas } from "@/lib/questoes";
import { useConfig, useMaterias } from "@/lib/useDados";
import { bancaDoAlvo } from "@/lib/concursos";
import { parseQuestoes, EXEMPLO } from "@/lib/importarQuestoes";
import { agoraMs } from "@/lib/datas";
import Icon from "@/components/Icon";
import Explicacao from "@/components/Explicacao";

type Aba = "treinar" | "banco" | "adicionar";

export default function Questoes() {
  const { materias } = useMaterias();
  const { config } = useConfig();
  const [aba, setAba] = useState<Aba>("treinar");
  const [nBanco, setNBanco] = useState<number | null>(null);
  const [resps, setResps] = useState<{ correta: boolean }[]>([]);
  const [filtros, setFiltros] = useState<{ materias: string[]; bancas: string[] }>({ materias: [], bancas: [] });

  const carregar = useCallback(async () => {
    const [q, r, f] = await Promise.all([
      supabase.from("dpe_questoes").select("id", { count: "exact", head: true }),
      todasPaginas<{ correta: boolean }>((de, ate) => supabase.from("dpe_respostas").select("correta").range(de, ate)),
      todasPaginas<{ materia: string | null; banca: string | null; materia_id: string | null }>((de, ate) => supabase.from("dpe_questoes").select("materia, banca, materia_id").range(de, ate)),
    ]);
    setNBanco(q.count ?? 0); setResps(r);
    const ms = new Set<string>(), bs = new Set<string>();
    f.forEach((x) => { const n = x.materia ?? materias.find((m) => m.id === x.materia_id)?.nome; if (n) ms.add(n); if (x.banca) bs.add(x.banca); });
    setFiltros({ materias: [...ms].sort(), bancas: [...bs].sort() });
  }, [materias]);
  useEffect(() => { carregar(); }, [carregar]);

  const meta = bancaDoAlvo(config?.concurso_alvo)?.meta ?? 70;
  const total = resps.length, certas = resps.filter((r) => r.correta).length;
  const taxa = total ? Math.round((certas / total) * 100) : null;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="h1 flex items-center gap-2"><Icon name="quiz" className="text-[26px] text-on-surface-variant" />Questões</h1>
          <p className="sub">Treine com questões de provas. Sua meta é {meta}% de acertos{config?.concurso_alvo ? `, pelo corte da banca de ${config.concurso_alvo}` : ""}.</p>
        </div>
        <div className="flex gap-2"><Link href="/simulados" className="btn-sec"><Icon name="timer" className="text-[18px]" />Simulados</Link><Link href="/desempenho" className="btn-sec"><Icon name="trending_up" className="text-[18px]" />Desempenho</Link></div>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3 mb-6">
        <div className="card"><div className="text-sm text-on-surface-variant">No banco</div><div className="metric mt-2">{nBanco ?? "…"}</div></div>
        <div className="card"><div className="text-sm text-on-surface-variant">Respondidas</div><div className="metric mt-2">{total}</div></div>
        <div className="card">
          <div className="text-sm text-on-surface-variant">Taxa de acerto</div>
          <div className={`metric mt-2 ${taxa != null && taxa >= meta ? "text-green-600" : "text-accent"}`}>{taxa != null ? `${taxa}%` : "—"}</div>
          {taxa != null && <div className="text-xs text-on-surface-variant mt-1">{taxa >= meta ? "Acima da meta" : `Faltam ${meta - taxa} pontos para a meta`}</div>}
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        {([["treinar", "Treinar"], ["banco", "Banco de questões"], ["adicionar", "Adicionar / importar"]] as const).map(([k, v]) => (
          <button key={k} className={`chip ${aba === k ? "chip-on" : "chip-off"}`} onClick={() => setAba(k)}>{v}</button>
        ))}
      </div>

      {aba === "treinar" && (nBanco === 0
        ? <div className="card text-center py-12"><Icon name="quiz" className="text-[40px] text-accent" /><p className="mt-3 font-medium">Seu banco ainda está vazio.</p><p className="text-sm text-on-surface-variant mb-4">As questões do CEI estão sendo importadas. Você também pode adicionar as suas.</p><button className="btn" onClick={() => setAba("adicionar")}>Adicionar questões</button></div>
        : <Treinar filtros={filtros} materias={materias} aoResponder={carregar} />)}
      {aba === "banco" && <Banco filtros={filtros} materias={materias} />}
      {aba === "adicionar" && <Adicionar materias={materias} aoSalvar={() => { carregar(); setAba("banco"); }} />}
    </div>
  );
}

type M = { id: string; nome: string }[];
type F = { materias: string[]; bancas: string[] };

function Treinar({ filtros, materias, aoResponder }: { filtros: F; materias: M; aoResponder: () => void }) {
  const [mat, setMat] = useState(""); const [banca, setBanca] = useState(""); const [modo, setModo] = useState("novas"); const [qtd, setQtd] = useState(20);
  const [fila, setFila] = useState<Questao[]>([]); const [i, setI] = useState(0);
  const [tent, setTent] = useState<string | null>(null); const [ini, setIni] = useState(0); const [iniQ, setIniQ] = useState(0);
  const [escolha, setEscolha] = useState<string | null>(null);
  const [placar, setPlacar] = useState({ feitas: 0, certas: 0 }); const [msg, setMsg] = useState(""); const [aviso, setAviso] = useState("");
  const atual = fila[i] ?? null;

  async function comecar() {
    setAviso("");
    const { data } = await supabase.rpc("dpe_questoes_sortear", { p_materia: mat || null, p_banca: banca || null, p_modo: modo, p_limite: qtd });
    const qs = (data as Questao[]) ?? [];
    if (!qs.length) return setAviso("Nenhuma questão com esses filtros.");
    const titulo = ["Treino", mat, banca].filter(Boolean).join(" · ");
    const { data: t } = await supabase.from("dpe_tentativas").insert({ tipo: "treino", titulo, total: 0 }).select("id").single();
    setTent(t?.id ?? null); setFila(qs); setI(0); setEscolha(null); setMsg(""); setPlacar({ feitas: 0, certas: 0 });
    const agora = agoraMs(); setIni(agora); setIniQ(agora);
  }

  async function responder(letra: string) {
    if (!atual || escolha) return;
    setEscolha(letra);
    const correta = letra === atual.gabarito;
    const p = { feitas: placar.feitas + 1, certas: placar.certas + (correta ? 1 : 0) }; setPlacar(p);
    const agora = agoraMs();
    await supabase.from("dpe_respostas").insert({ questao_id: atual.id, resposta: letra, correta, segundos: Math.round((agora - iniQ) / 1000), tentativa_id: tent });
    if (tent) await supabase.from("dpe_tentativas").update({ total: p.feitas, certas: p.certas, erradas: p.feitas - p.certas, finalizada_em: new Date().toISOString(), segundos: Math.round((agora - ini) / 1000) }).eq("id", tent);
    aoResponder();
  }

  function proxima() { setI(i + 1); setEscolha(null); setMsg(""); setIniQ(agoraMs()); }
  function encerrar() { setFila([]); setTent(null); }

  if (!atual)
    return (
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-[1fr_18rem]">
        <section className="card text-center py-10">
          {placar.feitas > 0 && <div className="mb-6"><p className="text-sm text-on-surface-variant">Treino encerrado</p><p className="metric">{placar.certas}/{placar.feitas} <span className="text-base font-medium text-on-surface-variant">({Math.round((placar.certas / placar.feitas) * 100)}%)</span></p><Link href="/desempenho" className="text-sm text-accent underline">Ver no desempenho</Link></div>}
          <p className="text-on-surface-variant mb-4">Escolha os filtros e comece. Cada resposta fica registrada com data, tempo e acerto.</p>
          <button className="btn" onClick={comecar}><Icon name="play_arrow" className="text-[16px]" />Começar treino</button>
          {aviso && <p className="text-sm text-error mt-3">{aviso}</p>}
        </section>
        <Filtros {...{ filtros, mat, setMat, banca, setBanca, modo, setModo, qtd, setQtd }} />
      </div>
    );

  const opcoes = opcoesDe(atual);
  return (
    <div className="grid gap-4 grid-cols-1 lg:grid-cols-[1fr_18rem]">
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-xs text-on-surface-variant">{[atual.banca, atual.concurso, atual.ano, nomeMateria(atual, materias), atual.assunto].filter(Boolean).join(" · ")}</div>
          <span className="pill bg-surface-low text-on-surface-variant num">Questão {i + 1} de {fila.length}</span>
        </div>
        <p className="whitespace-pre-wrap leading-relaxed text-[15px]">{atual.enunciado}</p>
        <div className="mt-5 space-y-2">
          {opcoes.map(([l, t]) => {
            const certo = escolha && l === atual.gabarito, errado = escolha === l && l !== atual.gabarito;
            return (
              <button key={l} disabled={!!escolha} onClick={() => responder(l)}
                className={`w-full text-left flex gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${certo ? "border-green-500 bg-green-50" : errado ? "border-red-400 bg-red-50" : "border-line hover:bg-surface-low"}`}>
                <span className={`w-6 h-6 shrink-0 rounded-full grid place-items-center text-xs font-semibold ${certo ? "bg-green-600 text-white" : errado ? "bg-red-500 text-white" : "bg-surface-low"}`}>{l}</span>
                <span>{t}</span>
              </button>
            );
          })}
        </div>
        {escolha && (
          <div className="mt-5 space-y-3">
            <div className={`rounded-lg p-3 text-sm ${escolha === atual.gabarito ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
              {escolha === atual.gabarito ? "Acertou!" : `Errou. Gabarito: ${atual.gabarito}.`}
              {atual.comentario && <div className="mt-2 text-on-surface whitespace-pre-wrap">{atual.comentario}</div>}
              {atual.url && <a href={atual.url} target="_blank" rel="noreferrer" className="ml-2 underline">Ver a resolução no CEI</a>}
            </div>
            <Explicacao key={atual.id} questaoId={atual.id} />
            <div className="flex flex-wrap gap-2">
              {i + 1 < fila.length ? <button className="btn" onClick={proxima}>Próxima<Icon name="arrow_forward" className="text-[18px]" /></button> : <button className="btn" onClick={encerrar}>Encerrar treino</button>}
              {escolha !== atual.gabarito && <button className="btn-sec" onClick={async () => { await mandarParaCaderno(atual, materias); setMsg("Enviada ao caderno de erros."); }}><Icon name="bookmark_add" className="text-[18px]" />Mandar para o caderno de erros</button>}
              {msg && <span className="text-sm text-accent self-center">{msg}</span>}
            </div>
          </div>
        )}
      </section>
      <aside className="card h-fit space-y-3">
        <div className="text-sm text-on-surface-variant">Neste treino</div>
        <div className="metric">{placar.certas}/{placar.feitas}</div>
        <div className="barra"><div className="!bg-green-500" style={{ width: `${placar.feitas ? (placar.certas / placar.feitas) * 100 : 0}%` }} /></div>
        <button className="btn-sec w-full" onClick={encerrar}>Encerrar agora</button>
      </aside>
    </div>
  );
}

function Filtros(p: { filtros: F; mat: string; setMat: (v: string) => void; banca: string; setBanca: (v: string) => void; modo: string; setModo: (v: string) => void; qtd: number; setQtd: (v: number) => void }) {
  return (
    <aside className="card space-y-3 h-fit">
      <div><div className="label">Matéria</div><select className="input" value={p.mat} onChange={(e) => p.setMat(e.target.value)}><option value="">Todas</option>{p.filtros.materias.map((m) => <option key={m}>{m}</option>)}</select></div>
      <div><div className="label">Banca</div><select className="input" value={p.banca} onChange={(e) => p.setBanca(e.target.value)}><option value="">Todas</option>{p.filtros.bancas.map((b) => <option key={b}>{b}</option>)}</select></div>
      <div><div className="label">Quais</div><select className="input" value={p.modo} onChange={(e) => p.setModo(e.target.value)}><option value="novas">Nunca respondidas</option><option value="erradas">Que errei da última vez</option><option value="todas">Todas</option></select></div>
      <div><div className="label">Quantidade</div><select className="input" value={p.qtd} onChange={(e) => p.setQtd(Number(e.target.value))}>{[10, 20, 30, 50, 100].map((n) => <option key={n} value={n}>{n} questões</option>)}</select></div>
    </aside>
  );
}

function Banco({ filtros, materias }: { filtros: F; materias: M }) {
  const [mat, setMat] = useState(""); const [banca, setBanca] = useState(""); const [busca, setBusca] = useState(""); const [pag, setPag] = useState(0);
  const [lista, setLista] = useState<Questao[]>([]); const [n, setN] = useState(0);
  const [stats, setStats] = useState<Map<string, { n: number; c: number }>>(new Map());
  useEffect(() => {
    let q = supabase.from("dpe_questoes").select("*", { count: "exact" }).order("ano", { ascending: false, nullsFirst: false }).range(pag * 30, pag * 30 + 29);
    if (mat) q = q.eq("materia", mat); if (banca) q = q.eq("banca", banca); if (busca) q = q.ilike("enunciado", `%${busca}%`);
    q.then(async ({ data, count }) => {
      const qs = (data as Questao[]) ?? []; setLista(qs); setN(count ?? 0);
      const { data: r } = await supabase.from("dpe_respostas").select("questao_id, correta").in("questao_id", qs.map((x) => x.id));
      const m = new Map<string, { n: number; c: number }>(); (r ?? []).forEach((x) => { const s = m.get(x.questao_id) ?? { n: 0, c: 0 }; s.n++; if (x.correta) s.c++; m.set(x.questao_id, s); }); setStats(m);
    });
  }, [mat, banca, busca, pag]);
  return (
    <section className="card !p-0">
      <div className="p-4 flex flex-wrap gap-2 border-b border-line">
        <input className="input !w-56" placeholder="Buscar no enunciado" value={busca} onChange={(e) => { setBusca(e.target.value); setPag(0); }} />
        <select className="input !w-auto" value={mat} onChange={(e) => { setMat(e.target.value); setPag(0); }}><option value="">Todas as matérias</option>{filtros.materias.map((m) => <option key={m}>{m}</option>)}</select>
        <select className="input !w-auto" value={banca} onChange={(e) => { setBanca(e.target.value); setPag(0); }}><option value="">Todas as bancas</option>{filtros.bancas.map((b) => <option key={b}>{b}</option>)}</select>
        <span className="text-sm text-on-surface-variant self-center ml-auto num">{n} questões</span>
      </div>
      <div className="divide-y divide-line">
        {lista.map((q) => { const s = stats.get(q.id); return (
          <div key={q.id} className="p-4 flex gap-3">
            <span className="icone-q !w-9 !h-9 bg-accent"><Icon name="quiz" className="text-[18px]" /></span>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-on-surface-variant">{[q.banca, q.concurso, q.ano, nomeMateria(q, materias), q.tipo === "certo_errado" ? "Certo/errado" : null].filter(Boolean).join(" • ")}</div>
              <div className="text-sm line-clamp-3 mt-0.5">{q.enunciado}</div>
            </div>
            <span className={`pill h-fit whitespace-nowrap ${!s ? "bg-slate-600 text-white" : s.c === s.n ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{s ? `${s.c}/${s.n} certas` : "Não respondida"}</span>
          </div>); })}
        {!lista.length && <p className="p-4 text-sm text-on-surface-variant">Nenhuma questão.</p>}
      </div>
      {n > 30 && <div className="p-3 flex justify-center gap-2 border-t border-line"><button className="btn-sec" disabled={!pag} onClick={() => setPag(pag - 1)}>Anterior</button><span className="text-sm self-center num">{pag + 1} / {Math.ceil(n / 30)}</span><button className="btn-sec" disabled={(pag + 1) * 30 >= n} onClick={() => setPag(pag + 1)}>Próxima</button></div>}
    </section>
  );
}

function Adicionar({ materias, aoSalvar }: { materias: M; aoSalvar: () => void }) {
  const [texto, setTexto] = useState(""); const [padraoMat, setPadraoMat] = useState(""); const [msg, setMsg] = useState("");
  const previa = useMemo(() => (texto.trim() ? parseQuestoes(texto) : null), [texto]);

  async function importar() {
    if (!previa?.questoes.length) return;
    const acharMat = (n: string | null) => {
      if (!n) return padraoMat || null;
      const k = n.toLowerCase();
      return materias.find((m) => m.nome.toLowerCase() === k)?.id ?? materias.find((m) => m.nome.toLowerCase().includes(k) || k.includes(m.nome.toLowerCase()))?.id ?? (padraoMat || null);
    };
    const linhas = previa.questoes.map(({ materia, ...q }) => ({ ...q, materia_id: acharMat(materia) }));
    const { error } = await supabase.from("dpe_questoes").insert(linhas);
    if (error) return setMsg("Erro: " + error.message);
    setTexto(""); aoSalvar();
  }

  return (
    <div className="grid gap-4 grid-cols-1 lg:grid-cols-[1fr_20rem]">
      <section className="card space-y-3">
        <div className="flex justify-between items-center"><h2 className="h2 text-base">Cole uma ou várias questões</h2><button className="text-sm text-accent-deep underline" onClick={() => setTexto(EXEMPLO)}>Ver exemplo</button></div>
        <textarea className="input min-h-80 font-mono text-xs" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={"### Banca | Concurso Ano | Matéria\nEnunciado\nA) ...\nB) ...\nGabarito: B\nComentário: ..."} />
        <div className="flex flex-wrap gap-2 items-center">
          <select className="input max-w-xs" value={padraoMat} onChange={(e) => setPadraoMat(e.target.value)}><option value="">Matéria padrão (se não reconhecer)</option>{materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select>
          <button className="btn" disabled={!previa?.questoes.length} onClick={importar}>Importar {previa?.questoes.length ?? 0} {previa?.questoes.length === 1 ? "questão" : "questões"}</button>
        </div>
        {previa?.erros.map((e) => <p key={e} className="text-sm text-error">{e}</p>)}
        {msg && <p className="text-sm text-error">{msg}</p>}
      </section>
      <aside className="card text-sm space-y-2 h-fit">
        <h2 className="h2 text-base">Como funciona</h2>
        <p>Cada questão começa com <code>###</code> seguido de banca, concurso e matéria separados por <code>|</code>.</p>
        <p>Depois vem o enunciado, as alternativas <code>A)</code> a <code>E)</code> e a linha <code>Gabarito:</code>. Sem alternativas, a questão vira certo/errado (gabarito C ou E).</p>
        <p>O comentário é opcional e aparece depois que você responde.</p>
        <p className="text-on-surface-variant">Tem provas em PDF? Me envie pelo chat que eu converto para este formato.</p>
      </aside>
    </div>
  );
}
