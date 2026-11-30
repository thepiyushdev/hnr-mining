# HNR Mining — Telegram Mini App
1. Supabase SQL editor: run `supabase/schema.sql`, then `supabase/migration_telegram.sql`. Change admin pw: `select change_admin_password('CHANGE_ME_NOW','new');`
2. Edge functions (supabase CLI): `supabase secrets set TELEGRAM_BOT_TOKEN=... BSCSCAN_API_KEY=...` then
   `supabase functions deploy telegram-auth --no-verify-jwt` and `supabase functions deploy verify-bep20-deposit`.
   Local-only: `ALLOW_DEV=true` enables dev login; never set it in production.
3. App: `cp .env.example .env`, `npm i`, `npm run dev` (browser shows Dev Login when not inside Telegram). Deploy to Vercel (vercel.json included), set the 3 VITE_ vars.
4. Bot: see `bot/README.md`. In @BotFather create a Mini App (/newapp) pointing at your Vercel URL so `t.me/<bot>?startapp=<code>` works.
5. Admin: open `<your-url>/admin` in a normal browser.
