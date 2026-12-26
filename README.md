# DPE Estudos

Sistema de código aberto para **estudar para concursos** (feito pensando na Defensoria Pública): horas líquidas de
estudo, tópicos com revisões espaçadas (1, 7 e 30 dias), ciclo semanal, banco de questões, simulados, caderno de erros
e avisos por e-mail e Telegram — tudo em português.

Feito com **Next.js** (App Router) e **Supabase** (Postgres + Auth + Edge Functions + pg_cron).
Licença **MIT**: use, copie e modifique à vontade. Este repositório não traz nenhum dado nem conteúdo de cursos
ou questões: só o código e a estrutura do banco. Cadastre o seu próprio material.

## Como instalar

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) (o plano gratuito serve).
2. Rode no *SQL Editor*, em ordem: `supabase/migrations/0001_estrutura.sql` e `0002_rotinas.sql`
   (leia o topo do 0002: o endereço do projeto e a chave service_role vão para o cofre, nunca para o código).
3. Em *Authentication → URL Configuration*, coloque o endereço do seu site em *Site URL* e nas *Redirect URLs*.

### 2. Funções (Edge Functions, opcionais)

```bash
supabase functions deploy dpe-avisos dpe-telegram dpe-explicar
supabase secrets set APP_URL_DPE=https://seu-site BREVO_API_KEY=... BREVO_SENDER_EMAIL=voce@seu-dominio \
  TELEGRAM_BOT_TOKEN_DPE=... GEMINI_API_KEY=...   # só os que for usar
```

- `dpe-avisos`: lembretes de estudo e revisões (e-mail e Telegram), chamada pela rotina a cada 15 minutos.
- `dpe-telegram`: bot do Telegram com comandos (webhook).
- `dpe-explicar`: explicação de questões com IA (Gemini).

### 3. O site

```bash
cp .env.example .env.local   # URL e chave publicável do Supabase
npm install
npm run dev                  # http://localhost:3000
```

Para publicar, importe o repositório na [Vercel](https://vercel.com) e cadastre as mesmas variáveis.
