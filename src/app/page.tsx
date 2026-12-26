"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, type Sessao, type Revisao, type Topico } from "@/lib/supabase";
import { useConfig, useMaterias } from "@/lib/useDados";
import { fmtMin, hojeISO, inicioSemana, fmtData } from "@/lib/datas";
import { importarDadosIniciais } from "@/lib/importar";
import Icon from "@/components/Icon";

type RevComTopico = Revisao & { dpe_topicos: Pick<Topico, "titulo" | "materia_id"> | null };
type Resp = { correta: boolean; created_at: string };

function Sparkline({ valores, cor = "#006b5f" }: { valores: number[]; cor?: string }) {
  const max = Math.max(1, ...valores);
  const pts = valores.map((v, i) => `${(i / Math.max(1, valores.length - 1)) * 100},${28 - (v / max) * 24}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" className="w-full h-8" preserveAspectRatio="none" aria-hidden>
      <polyline points={pts} fill="none" stroke={cor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default function Painel() {
  const { materias, carregado, recarregar } = useMaterias();
  const { config } = useConfig();
  const [sessoes, setSessoes] = useState<Sessao[]>([]);
  const [revs, setRevs] = useState<RevComTopico[]>([]);
  const [resps, setResps] = useState<Resp[]>([]);
  const [nErros, setNErros] = useState(0);
  const [nome, setNome] = useState("");
  const [importando, setImportando] = useState(false);
  const hoje = hojeISO();

  const carregar = useCallback(async () => {
    const desde = new Date(); desde.setDate(desde.getDate() - 90);
    const [s, r, q, u, e] = await Promise.all([
      supabase.from("dpe_sessoes").select("*").gte("inicio", desde.toISOString()).order("inicio", { ascending: false }),
      supabase.from("dpe_revisoes").select("*, dpe_topicos(titulo, materia_id)").is("feita_em", null).lte("data_prevista", hoje).order("data_prevista"),
      supabase.from("dpe_respostas").select("correta, created_at").gte("created_at", desde.toISOString()),
      supabase.auth.getUser(),
      supabase.from("dpe_erros").select("id", { count: "exact", head: true }).eq("resolvido", false),
    ]);
    setNErros(e.count ?? 0);
    setSessoes(s.data ?? []);
    setRevs((r.data as RevComTopico[]) ?? []);
    setResps((q.data as Resp[]) ?? []);
    const email = u.data.user?.email ?? "";
    const n = email.split("@")[0].replace(/[._\d]+/g, " ").trim().split(" ")[0] ?? "";
    setNome(n ? n[0].toUpperCase() + n.slice(1) : "");
  }, [hoje]);
  useEffect(() => { carregar(); }, [carregar]);

  const semana = useMemo(() => { const ini = inicioSemana(); return sessoes.filter((s) => new Date(s.inicio) >= ini); }, [sessoes]);
  const minSemana = semana.reduce((a, s) => a + s.minutos_liquidos, 0);
  const meta = config?.meta_min_semana ?? 1020;
  const pct = Math.min(100, Math.round((minSemana / meta) * 100));

  // minutos por dia (ISO) nos últimos 90 dias
  const porDia = useMemo(() => {
    const m = new Map<string, number>();
    sessoes.forEach((s) => { const d = hojeISO(new Date(s.inicio)); m.set(d, (m.get(d) ?? 0) + s.minutos_liquidos); });
    return m;
  }, [sessoes]);
  const ultimosDias = useMemo(() => {
    const out: string[] = []; const d = new Date(Date.parse(hoje + "T12:00:00"));
    for (let i = 0; i < 84; i++) { out.unshift(hojeISO(d)); d.setDate(d.getDate() - 1); }
    return out;
  }, [hoje]);
  const ult7 = ultimosDias.slice(-7).map((d) => porDia.get(d) ?? 0);
  const minHoje = porDia.get(hoje) ?? 0;

  const sequencia = useMemo(() => {
    let n = 0; const d = new Date();
    if (!porDia.has(hojeISO(d))) d.setDate(d.getDate() - 1);
    while (porDia.has(hojeISO(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }, [porDia]);

  const acerto = useMemo(() => {
    if (!resps.length) return null;
    return Math.round((resps.filter((r) => r.correta).length / resps.length) * 100);
  }, [resps]);
  const acertoSemanas = useMemo(() => {
    const out: number[] = [];
    for (let w = 7; w >= 0; w--) {
      const ini = Date.parse(hoje) - (w + 1) * 7 * 86400000, fim = ini + 7 * 86400000;
      const rs = resps.filter((r) => { const t = Date.parse(r.created_at); return t >= ini && t < fim; });
      out.push(rs.length ? rs.filter((r) => r.correta).length / rs.length : 0);
    }
    return out;
  }, [resps, hoje]);

  const porMateria = useMemo(() => {
    const m = new Map<string, number>();
    semana.forEach((s) => s.materia_id && m.set(s.materia_id, (m.get(s.materia_id) ?? 0) + s.minutos_liquidos));
    return materias.filter((x) => x.ativo && (x.minutos_semana > 0 || m.has(x.id)))
      .map((x) => ({ ...x, feito: m.get(x.id) ?? 0 }))
      .sort((a, b) => b.feito - a.feito || b.minutos_semana - a.minutos_semana);
  }, [semana, materias]);

  const diasProva = config?.data_prova ? Math.round((Date.parse(config.data_prova) - Date.parse(hoje)) / 86400000) : null;
  const nomeMat = (id?: string | null) => materias.find((m) => m.id === id);
  const dataLonga = new Date(Date.parse(hoje + "T12:00:00")).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  if (carregado && materias.length === 0)
    return (
      <div className="card max-w-lg">
        <h1 className="h1">Bem-vindo</h1>
        <p className="text-sm text-on-surface-variant mb-4">Vou cadastrar as 20 matérias do ciclo DPE e os 37 cadernos de jurisprudência do CEI. Você pode editar tudo depois.</p>
        <button className="btn" disabled={importando} onClick={async () => { setImportando(true); await importarDadosIniciais(); await recarregar(); setImportando(false); }}>
          {importando ? "Importando…" : "Importar dados iniciais"}
        </button>
      </div>
    );

  const maxDia = Math.max(60, ...ultimosDias.map((d) => porDia.get(d) ?? 0));
  const nivel = (min: number) => (min === 0 ? 0 : Math.min(4, Math.ceil((min / maxDia) * 4)));
  const corNivel = ["bg-surface-low", "bg-green-200", "bg-green-400", "bg-green-500", "bg-green-700"];

  const atrasadas = revs.filter((r) => r.data_prevista < hoje).length;
  const metaHoje = Math.round(meta / 6);
  const kpis = [
    { rot: "Horas hoje", val: fmtMin(minHoje), un: `de ${fmtMin(metaHoje)}`, ico: "schedule", cor: "bg-roxo", wm: "text-roxo", prog: Math.min(100, Math.round((minHoje / Math.max(1, metaHoje)) * 100)), barra: "bg-roxo", nota: `Progresso: ${Math.min(100, Math.round((minHoje / Math.max(1, metaHoje)) * 100))}%`, href: "/estudar", bt: "Estudar agora", extra: <Sparkline valores={ult7} cor="#8b5cf6" /> },
    { rot: "Revisões pendentes", val: String(revs.length), un: revs.length === 1 ? "revisão" : "revisões", ico: "event_repeat", cor: "bg-ambar", wm: "text-ambar", prog: revs.length ? Math.round(((revs.length - atrasadas) / revs.length) * 100) : 100, barra: "bg-ambar", nota: atrasadas ? `${atrasadas} atrasada(s)` : "Tudo em dia", href: "/topicos", bt: "Ver revisões", extra: null },
    { rot: "Taxa de acerto", val: acerto === null ? "—" : `${acerto}%`, un: acerto === null ? "" : "nas questões", ico: "task_alt", cor: "bg-azul", wm: "text-azul", prog: acerto ?? 0, barra: "bg-azul", nota: acerto === null ? "Nenhuma questão ainda" : `${resps.length} respondidas em 90 dias`, href: "/questoes", bt: "Treinar questões", extra: <Sparkline valores={acertoSemanas} cor="#3b82f6" /> },
    { rot: "Caderno de erros", val: String(nErros), un: nErros === 1 ? "para revisar" : "para revisar", ico: "error_outline", cor: "bg-verde", wm: "text-verde", prog: 0, barra: "bg-verde", nota: `Sequência: ${sequencia} ${sequencia === 1 ? "dia" : "dias"} estudando`, href: "/erros", bt: "Revisar erros", extra: null },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="h1 flex items-center gap-2"><Icon name="dashboard" className="text-[26px] text-on-surface-variant" />Painel</h1>
          <p className="text-sm text-on-surface-variant mt-0.5">{saudacao()}{nome && `, ${nome}`}. {dataLonga[0]?.toUpperCase() + dataLonga.slice(1)}.</p>
        </div>
        <Link href="/estudar" className="btn self-start sm:self-auto"><Icon name="play_arrow" className="text-[20px]" />Iniciar sessão de estudo</Link>
      </header>

      <section className="card">
        <div className="flex items-start gap-4">
          <span className="w-10 h-10 rounded-lg bg-green-50 text-green-600 grid place-items-center shrink-0"><Icon name="trending_up" className="text-[22px]" /></span>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-sm">Progresso da semana</p>
                <p className="text-xs text-on-surface-variant mt-0.5 num">{fmtMin(minSemana)} de {fmtMin(meta)} líquidas</p>
              </div>
              <span className="text-xl font-bold text-green-600 num">{pct}%</span>
            </div>
            <div className="barra mt-3"><div className="!bg-green-500" style={{ width: `${Math.max(pct, 1)}%` }} /></div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-xs text-on-surface-variant">
              <span className="flex items-center gap-1.5"><Icon name="event" className="text-[16px] text-accent" />{diasProva !== null ? <><b className="text-on-surface num">{diasProva} dias</b> para a prova ({fmtData(config!.data_prova!)})</> : <>Defina a data da prova em <Link href="/config" className="text-accent underline">Ajustes</Link></>}</span>
              {config?.concurso_alvo && <span className="flex items-center gap-1.5"><Icon name="flag" className="text-[16px] text-accent" />Alvo: <b className="text-on-surface">{config.concurso_alvo}</b></span>}
              <span className="flex items-center gap-1.5"><Icon name="local_fire_department" className="text-[16px] text-accent" /><b className="text-on-surface">{sequencia}</b> {sequencia === 1 ? "dia" : "dias"} seguidos</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.rot} className="card !p-5 relative overflow-hidden flex flex-col">
            <Icon name={k.ico} className={`absolute -right-3 -top-3 text-[96px] opacity-[0.07] ${k.wm}`} />
            <div className="flex justify-between items-start gap-2 relative">
              <p className="text-sm font-semibold leading-snug">{k.rot}</p>
              <span className={`icone-q !w-9 !h-9 ${k.cor}`}><Icon name={k.ico} className="text-[20px]" /></span>
            </div>
            <p className="mt-3 relative"><span className="metric">{k.val}</span> <span className="text-sm text-on-surface-variant">{k.un}</span></p>
            <div className="h-8 mt-1">{k.extra}</div>
            <p className="text-xs text-on-surface-variant">{k.nota}</p>
            <div className="barra mt-2"><div className={k.barra} style={{ width: `${Math.max(k.prog, 1)}%` }} /></div>
            <Link href={k.href} className="btn-sec mt-4 w-full">{k.bt}</Link>
          </div>
        ))}
      </div>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
        <section className="card min-w-0 lg:col-span-2">
          <div className="flex justify-between items-center mb-3">
            <h2 className="h2 flex items-center gap-2"><Icon name="event_repeat" className="text-[20px] text-accent" />Revisões de hoje</h2>
            <Link href="/topicos" className="text-sm text-accent font-medium">Ver tópicos</Link>
          </div>
          {revs.length === 0 && <p className="text-sm text-on-surface-variant py-4">Nada pendente. Bom trabalho!</p>}
          <ul className="divide-y divide-line max-h-[360px] overflow-y-auto">
            {revs.map((r) => {
              const mat = nomeMat(r.dpe_topicos?.materia_id);
              return (
                <li key={r.id} className="flex items-center gap-3 py-3">
                  <span className="icone-q !w-9 !h-9 !rounded-lg" style={{ background: mat?.cor ?? "#15803d" }}><Icon name="folder" className="text-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm truncate">{r.dpe_topicos?.titulo}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-on-surface-variant">
                      {mat && <span>{mat.nome}</span>}<span>•</span><span>revisão de {r.etapa} {r.etapa === 1 ? "dia" : "dias"}</span>
                      {r.data_prevista < hoje && <span className="pill bg-error-container text-error">Atrasada · {fmtData(r.data_prevista)}</span>}
                    </div>
                  </div>
                  <button className="btn-sec !px-3 !py-1.5 shrink-0" onClick={async () => { await supabase.from("dpe_revisoes").update({ feita_em: hoje }).eq("id", r.id); carregar(); }}>
                    <Icon name="check" className="text-[18px] text-green-600" />Feita
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card min-w-0">
          <div className="flex justify-between items-center mb-4">
            <h2 className="h2 flex items-center gap-2"><Icon name="calendar_month" className="text-[20px] text-accent" />Constância</h2>
            <span className="text-xs text-on-surface-variant">12 semanas</span>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
            {ultimosDias.map((d) => {
              const min = porDia.get(d) ?? 0;
              return <div key={d} title={`${fmtData(d)}: ${fmtMin(min)}`} className={`w-3.5 h-3.5 rounded-[4px] ${corNivel[nivel(min)]}`} />;
            })}
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-xs text-on-surface-variant">
            <span>menos</span>{corNivel.map((c) => <span key={c} className={`w-3 h-3 rounded-[3px] ${c}`} />)}<span>mais</span>
          </div>
        </section>
      </div>

      <section>
        <div className="flex justify-between items-center mb-3">
          <h2 className="h2 flex items-center gap-2"><Icon name="autorenew" className="text-[20px] text-accent" />Ciclo da semana</h2>
          <span className="text-xs text-on-surface-variant flex items-center gap-1"><Icon name="folder" className="text-[16px]" />{porMateria.length} matérias · <Link href="/ciclo" className="text-accent font-medium">ajustar</Link></span>
        </div>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          {porMateria.map((m) => {
            const p = m.minutos_semana ? Math.min(100, Math.round((m.feito / m.minutos_semana) * 100)) : 100;
            return (
              <div key={m.id} className="card !p-5 flex flex-col">
                <div className="flex items-start gap-3">
                  <span className="icone-q !w-11 !h-11" style={{ background: m.cor ?? "#15803d" }}><Icon name="folder" className="text-[22px]" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm leading-snug line-clamp-2">{m.nome}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5 num">meta {fmtMin(m.minutos_semana)}</p>
                  </div>
                  <span className={`pill num ${p >= 100 ? "bg-green-100 text-green-700" : "bg-surface-low text-on-surface-variant"}`}>{p}%</span>
                </div>
                <p className="text-xs text-on-surface-variant mt-3 num">{fmtMin(m.feito)} de {fmtMin(m.minutos_semana)} estudadas</p>
                <div className="barra mt-2"><div style={{ width: `${Math.max(p, 1)}%`, background: m.cor ?? undefined }} /></div>
                <Link href="/estudar" className="btn-sec mt-4 w-full"><Icon name="play_arrow" className="text-[18px]" />{m.feito > 0 ? "Continuar estudando" : "Estudar"}</Link>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
