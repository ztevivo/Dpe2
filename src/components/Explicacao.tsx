"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import Icon from "./Icon";

function inline(t: string) {
  return t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p));
}
function Markdown({ texto }: { texto: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {texto.split("\n").map((l, i) => {
        const s = l.trim();
        if (!s) return null;
        if (s.startsWith("#")) return <p key={i} className="font-semibold text-on-surface pt-2">{s.replace(/^#+\s*/, "")}</p>;
        if (/^[-*]\s/.test(s)) return <p key={i} className="pl-4 relative before:content-['•'] before:absolute before:left-0 before:text-accent">{inline(s.slice(2))}</p>;
        return <p key={i}>{inline(s)}</p>;
      })}
    </div>
  );
}

export default function Explicacao({ questaoId }: { questaoId: string }) {
  const [texto, setTexto] = useState(""); const [erro, setErro] = useState(""); const [carregando, setCarregando] = useState(false);
  async function pedir(refazer = false) {
    setCarregando(true); setErro("");
    const { data, error } = await supabase.functions.invoke("dpe-explicar", { body: { questao_id: questaoId, refazer } });
    setCarregando(false);
    if (error || data?.erro) {
      let m = data?.erro as string | undefined;
      if (!m && error && "context" in error) { try { m = (await (error as { context: Response }).context.json()).erro; } catch { /* sem corpo */ } }
      return setErro(m ?? "Não consegui gerar a explicação agora.");
    }
    setTexto(data.texto);
  }
  if (!texto)
    return (
      <div>
        <button className="btn-sec !py-1.5" disabled={carregando} onClick={() => pedir()}><Icon name="ia" className="text-[16px] text-roxo" />{carregando ? "Gerando explicação…" : "Explicar com IA"}</button>
        {erro && <p className="text-xs text-error mt-2">{erro}</p>}
      </div>
    );
  return (
    <div className="rounded-xl border border-roxo/30 bg-violet-50/60 p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-semibold text-roxo flex items-center gap-1.5"><Icon name="ia" className="text-[14px]" />Explicação da IA (Gemini)</p>
        <button className="text-xs text-on-surface-variant hover:text-roxo" disabled={carregando} onClick={() => pedir(true)}>{carregando ? "gerando…" : "gerar de novo"}</button>
      </div>
      <Markdown texto={texto} />
      <p className="text-[11px] text-on-surface-variant mt-3">Gerada por IA: confira artigos e súmulas na lei antes de memorizar.</p>
    </div>
  );
}
