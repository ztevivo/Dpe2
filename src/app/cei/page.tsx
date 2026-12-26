"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, type CeiAula, type CeiCurso, type CeiFeita } from "@/lib/supabase";
import { useConfig } from "@/lib/useDados";
import { fmtMin, fmtData } from "@/lib/datas";
import Icon from "@/components/Icon";

async function todas<T>(tabela: string, colunas: string, ordem: string[]): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    let q = supabase.from(tabela).select(colunas).range(de, de + 999);
    for (const o of ordem) q = q.order(o);
    const { data } = await q;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

export default function Cei() {
  const { config } = useConfig();
  const [cursos, setCursos] = useState<CeiCurso[]>([]);
  const [aulas, setAulas] = useState<CeiAula[]>([]);
  const [feitas, setFeitas] = useState<Map<string, string>>(new Map());
  const [carregado, setCarregado] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [aberto, setAberto] = useState<string | null>(null);
  const [trilha, setTrilha] = useState("");
  const [busca, setBusca] = useState("");
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const [c, a, f] = await Promise.all([
      todas<CeiCurso>("dpe_cei_cursos", "*", ["onda", "ordem_plano", "nome"]),
      todas<CeiAula>("dpe_cei_aulas", "id, curso_id, ordem, titulo, duracao_min, url, materiais", ["curso_id", "ordem"]),
      todas<CeiFeita>("dpe_cei_feitas", "aula_id, concluida_em", ["aula_id"]),
    ]);
    setCursos(c); setAulas(a); setFeitas(new Map(f.map((x) => [x.aula_id, x.concluida_em]))); setCarregado(true);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const porCurso = useMemo(() => {
    const m = new Map<string, CeiAula[]>();
    aulas.forEach((a) => { const l = m.get(a.curso_id) ?? []; l.push(a); m.set(a.curso_id, l); });
    return m;
  }, [aulas]);
  const trilhas = useMemo(() => Array.from(new Set(cursos.map((c) => c.trilha))), [cursos]);
  const vel = Number(config?.velocidade_video ?? 1.5);
  const metaDia = Math.round((config?.meta_min_semana ?? 1020) / 6);

  // Fila do plano: aulas não feitas, na ordem onda → ordem do plano → aula
  const fila = useMemo(() => {
    const out: (CeiAula & { curso: CeiCurso })[] = [];
    for (const c of cursos) if (c.onda != null) for (const a of porCurso.get(c.id) ?? []) if (!feitas.has(a.id)) out.push({ ...a, curso: c });
    return out;
  }, [cursos, porCurso, feitas]);
  const hoje = useMemo(() => {
    const out: typeof fila = []; let t = 0;
    for (const a of fila) { if (out.length && t >= metaDia) break; out.push(a); t += (a.duracao_min ?? 30) / vel; if (out.length >= 12) break; }
    return out;
  }, [fila, metaDia, vel]);

  const total = aulas.length, nFeitas = aulas.filter((a) => feitas.has(a.id)).length;
  const pctGeral = total ? Math.round((nFeitas / total) * 100) : 0;

  async function concluir(ids: string[]) {
    if (!ids.length) return;
    setSalvando(true);
    const { data, error } = await supabase.rpc("dpe_cei_concluir", { p_aulas: ids });
    setSalvando(false); setSel(new Set());
    setMsg(error ? "Erro: " + error.message : `${data} aula(s) marcadas. Horas lançadas e revisões de 1, 7 e 30 dias criadas.`);
    carregar();
  }
  async function desfazer(id: string) { await supabase.rpc("dpe_cei_desfazer", { p_aula: id }); carregar(); }
  const alternar = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const LinhaAula = ({ a, curso }: { a: CeiAula; curso?: CeiCurso }) => {
    const feita = feitas.get(a.id);
    return (
      <li className="flex items-center gap-3 py-2.5">
        {feita ? (
          <span className="w-6 h-6 rounded-full bg-green-500 text-white grid place-items-center shrink-0" title={`Concluída em ${fmtData(feita)}`}><Icon name="check" className="text-[14px]" /></span>
        ) : (
          <input type="checkbox" aria-label="Selecionar aula" className="w-5 h-5 shrink-0 accent-[#15803d]" checked={sel.has(a.id)} onChange={() => alternar(a.id)} />
        )}
        <span className="w-7 h-7 rounded-full bg-surface-low text-xs text-on-surface-variant grid place-items-center shrink-0 num">{a.ordem}</span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm truncate ${feita ? "text-on-surface-variant" : "font-medium"}`}>{a.titulo}</p>
          <p className="text-xs text-on-surface-variant flex flex-wrap gap-x-2">
            {curso && <span>{curso.nome}</span>}
            {a.duracao_min != null && <span className="flex items-center gap-1"><Icon name="schedule" className="text-[12px]" />{fmtMin(a.duracao_min)} · {fmtMin(Math.round(a.duracao_min / vel))} em {vel}x</span>}
            {a.materiais?.map((m) => <a key={m.url} href={m.url} target="_blank" rel="noreferrer" className="text-accent flex items-center gap-1"><Icon name="pdf" className="text-[12px]" />{m.titulo}</a>)}
          </p>
        </div>
        {a.url && <a href={a.url} target="_blank" rel="noreferrer" className="btn-sec !px-3 !py-1.5 shrink-0"><Icon name="play_arrow" className="text-[14px] text-accent" />Assistir</a>}
        {!feita ? <button className="btn-sec !px-3 !py-1.5 shrink-0" disabled={salvando} onClick={() => concluir([a.id])}><Icon name="check" className="text-[16px] text-green-600" /><span className="hidden sm:inline">Feita</span></button>
          : <button className="text-xs text-on-surface-variant hover:text-error shrink-0 flex items-center gap-1" onClick={() => desfazer(a.id)}><Icon name="undo" className="text-[14px]" />desfazer</button>}
      </li>
    );
  };

  if (carregado && !cursos.length)
    return (
      <div>
        <h1 className="h1 flex items-center gap-2"><Icon name="cei" className="text-[26px] text-on-surface-variant" />Aulas do CEI</h1>
        <div className="card mt-6 text-center py-12">
          <Icon name="cei" className="text-[40px] text-accent" />
          <p className="font-semibold mt-3">A lista de aulas do CEI está sendo importada.</p>
          <p className="text-sm text-on-surface-variant mt-1">Assim que chegar, as aulas aparecem aqui na ordem do seu plano, com link direto para a plataforma.</p>
        </div>
      </div>
    );

  const visiveis = cursos.filter((c) => (!trilha || trilha === "*" || c.trilha === trilha) && (trilha || c.onda != null) && (!busca || c.nome.toLowerCase().includes(busca.toLowerCase())));

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="h1 flex items-center gap-2"><Icon name="cei" className="text-[26px] text-on-surface-variant" />Aulas do CEI</h1>
          <p className="text-sm text-on-surface-variant mt-0.5">Assista na plataforma e marque aqui. As horas e as revisões entram sozinhas.</p>
        </div>
        <div className="flex items-center gap-4 text-sm text-on-surface-variant">
          <span className="flex items-center gap-1.5"><Icon name="folder" className="text-[16px]" /><b className="text-on-surface num">{cursos.length}</b> cursos</span>
          <span className="flex items-center gap-1.5"><Icon name="cei" className="text-[16px]" /><b className="text-on-surface num">{total}</b> aulas</span>
        </div>
      </header>

      <section className="card">
        <div className="flex items-start gap-4">
          <span className="w-10 h-10 rounded-lg bg-green-50 text-green-600 grid place-items-center shrink-0"><Icon name="trending_up" className="text-[22px]" /></span>
          <div className="flex-1">
            <div className="flex justify-between gap-3">
              <div><p className="font-semibold text-sm">Progresso no CEI</p><p className="text-xs text-on-surface-variant num">{nFeitas} de {total} aulas concluídas</p></div>
              <span className="text-xl font-bold text-green-600 num">{pctGeral}%</span>
            </div>
            <div className="barra mt-3"><div className="!bg-green-500" style={{ width: `${Math.max(pctGeral, 1)}%` }} /></div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
          <h2 className="h2 flex items-center gap-2"><Icon name="play_arrow" className="text-[18px] text-accent" />Aulas de hoje</h2>
          <span className="text-xs text-on-surface-variant">próximas do plano, até {fmtMin(metaDia)} líquidas em {vel}x</span>
        </div>
        {hoje.length === 0 ? <p className="text-sm text-on-surface-variant py-3">Todas as aulas concluídas. 🎉</p> : (
          <>
            <ul className="divide-y divide-line">{hoje.map((a) => <LinhaAula key={a.id} a={a} curso={a.curso} />)}</ul>
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <button className="btn" disabled={!sel.size || salvando} onClick={() => concluir(Array.from(sel))}><Icon name="check" className="text-[18px]" />Marcar {sel.size || ""} selecionada{sel.size === 1 ? "" : "s"} como feita{sel.size === 1 ? "" : "s"}</button>
              {msg && <span className="text-sm text-on-surface-variant">{msg}</span>}
            </div>
          </>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h2 className="h2 mr-auto">Cursos</h2>
          <div className="relative"><Icon name="search" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] text-outline" /><input className="input !pl-8 !w-48" placeholder="Buscar curso" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
          <select className="input !w-auto" value={trilha} onChange={(e) => setTrilha(e.target.value)}>
            <option value="">Cursos do plano</option><option value="*">Todos os cursos</option>{trilhas.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          {visiveis.map((c) => {
            const la = porCurso.get(c.id) ?? []; const f = la.filter((a) => feitas.has(a.id)).length;
            const p = la.length ? Math.round((f / la.length) * 100) : 0;
            const prox = la.find((a) => !feitas.has(a.id));
            return (
              <div key={c.id} className={`card !p-5 flex flex-col ${aberto === c.id ? "sm:col-span-2 xl:col-span-3" : ""}`}>
                <div className="flex items-start gap-3">
                  <span className="icone-q !w-11 !h-11 bg-accent"><Icon name="folder" className="text-[22px]" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm leading-snug line-clamp-2">{c.nome}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{la.length} aulas · {c.trilha}{c.onda ? ` · onda ${c.onda}` : " · após o edital"}</p>
                    {c.em_regravacao && <span className="pill bg-amber-100 text-amber-700 mt-1 inline-block">em regravação no CEI</span>}
                  </div>
                  <span className={`pill num ${p === 100 ? "bg-green-100 text-green-700" : "bg-surface-low text-on-surface-variant"}`}>{p}%</span>
                </div>
                <p className="text-xs text-on-surface-variant mt-3 num">{f} de {la.length} concluídas</p>
                <div className="barra mt-2"><div style={{ width: `${Math.max(p, 1)}%` }} /></div>
                <div className="flex gap-2 mt-4">
                  {prox?.url ? <a href={prox.url} target="_blank" rel="noreferrer" className="btn-sec flex-1"><Icon name="play_arrow" className="text-[14px]" />{f ? "Continuar" : "Assistir"}</a>
                    : c.url && <a href={c.url} target="_blank" rel="noreferrer" className="btn-sec flex-1"><Icon name="open" className="text-[16px]" />Abrir no CEI</a>}
                  <button className="btn-sec flex-1" onClick={() => setAberto(aberto === c.id ? null : c.id)}><Icon name="expand" className={`text-[16px] transition-transform ${aberto === c.id ? "rotate-180" : ""}`} />Aulas</button>
                </div>
                {aberto === c.id && (
                  <div className="mt-4 border-t border-line pt-2">
                    <ul className="divide-y divide-line">{la.map((a) => <LinhaAula key={a.id} a={a} />)}</ul>
                    {sel.size > 0 && <button className="btn mt-3" disabled={salvando} onClick={() => concluir(Array.from(sel))}><Icon name="check" className="text-[18px]" />Marcar {sel.size} como feita(s)</button>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
