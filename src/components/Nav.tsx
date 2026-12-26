"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import Icon from "./Icon";

const GRUPOS = [
  ["Estudo", [
    ["/", "Painel", "dashboard"],
    ["/cei", "Aulas do CEI", "cei"],
    ["/estudar", "Estudar", "timer"],
    ["/topicos", "Tópicos", "folder"],
    ["/ciclo", "Ciclo da semana", "autorenew"],
    ["/questoes", "Questões", "quiz"],
    ["/simulados", "Simulados", "simulado"],
    ["/desempenho", "Desempenho", "trending_up"],
    ["/erros", "Caderno de erros", "error_outline"],
  ]],
  ["Preparação", [
    ["/concursos", "Concursos", "account_balance"],
    ["/config", "Ajustes", "settings"],
  ]],
] as const;

function Marca() {
  return (
    <Link href="/" className="flex items-center gap-3 px-2">
      <span className="w-9 h-9 rounded-lg bg-accent text-white grid place-items-center"><Icon name="balance" className="text-[20px]" /></span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-wide text-on-surface">DPE ESTUDOS</span>
        <span className="block text-[11px] text-on-surface-variant">Defensoria Pública</span>
      </span>
    </Link>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const p = usePathname();
  const [aberto, setAberto] = useState(false);
  const [email, setEmail] = useState("");
  const [menu, setMenu] = useState(false);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); }, []);
  useEffect(() => { setAberto(false); setMenu(false); }, [p]);
  const bruto = email.split("@")[0].replace(/[._\d]+/g, " ").trim().split(" ")[0] ?? "";
  const nome = bruto ? bruto[0].toUpperCase() + bruto.slice(1) : "";

  return (
    <div className="min-h-screen md:flex">
      {aberto && <div className="md:hidden fixed inset-0 z-40 bg-primary/40 backdrop-blur-sm" onClick={() => setAberto(false)} />}
      <aside className={`fixed md:sticky left-0 top-0 z-50 h-screen w-64 shrink-0 bg-white/80 backdrop-blur-xl border-r border-line transition-transform duration-200 ease-out ${aberto ? "translate-x-0" : "-translate-x-full"} md:translate-x-0`}>
        <div className="flex flex-col h-full px-3 py-5 overflow-y-auto">
          <div className="mb-6"><Marca /></div>
          <nav aria-label="Navegação principal" className="space-y-5">
            {GRUPOS.map(([grupo, itens]) => (
              <div key={grupo}>
                <p className="px-3 mb-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase text-outline">{grupo}</p>
                <div className="space-y-0.5">
                  {itens.map(([href, rot, ic]) => {
                    const ativo = p === href;
                    return (
                      <Link key={href} href={href} aria-current={ativo ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition-colors ${ativo ? "bg-accent text-white font-medium shadow-sm shadow-accent/30" : "text-on-surface-variant hover:bg-surface-low hover:text-on-surface"}`}>
                        <Icon name={ic} className="text-[18px]" />
                        <span className="flex-1">{rot}</span>
                        {ativo && <Icon name="chevron_right" className="text-[18px]" />}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
          <div className="mt-auto pt-4">
            
            <div className="rounded-xl border border-line bg-surface-low/60 p-3 text-xs text-on-surface-variant leading-relaxed">
              <span className="font-semibold text-on-surface">Dica:</span> pause o cronômetro sempre que parar. Só conta hora líquida.
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-line" style={{ boxShadow: "0 8px 32px rgba(0,0,0,.04)" }}>
          <div className="h-14 px-4 sm:px-6 flex items-center gap-3">
            <button aria-label="Abrir menu" className="md:hidden p-1.5 -ml-1.5 rounded-lg text-on-surface-variant hover:bg-surface-low" onClick={() => setAberto(true)}><Icon name="menu" className="text-[22px]" /></button>
            <p className="text-sm text-on-surface-variant truncate">Bem-vindo{nome && <>, <b className="text-on-surface font-semibold">{nome}</b></>}</p>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/estudar" aria-label="Estudar agora" className="w-9 h-9 rounded-full bg-primary-soft text-accent grid place-items-center hover:bg-accent hover:text-white transition-colors"><Icon name="local_fire_department" className="text-[20px]" /></Link>
              <Link href="/config" aria-label="Ajustes" className="w-9 h-9 rounded-full text-on-surface-variant grid place-items-center hover:bg-surface-low"><Icon name="notifications" className="text-[20px]" /></Link>
              <div className="relative">
                <button aria-label="Conta" onClick={() => setMenu(!menu)} className="w-9 h-9 rounded-full bg-surface-low border border-line text-on-surface-variant grid place-items-center hover:border-outline-variant"><Icon name="person" className="text-[20px]" /></button>
                {menu && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl border border-line bg-white p-2 shadow-lg z-50">
                    <p className="px-3 py-2 text-xs text-on-surface-variant truncate">{email}</p>
                    <Link href="/config" className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-surface-low"><Icon name="settings" className="text-[18px]" />Ajustes</Link>
                    <button className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-error hover:bg-error-container/50" onClick={() => supabase.auth.signOut()}><Icon name="logout" className="text-[18px]" />Sair</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        <main className="flex-1"><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">{children}</div></main>
      </div>
    </div>
  );
}
