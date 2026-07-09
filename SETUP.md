# RealtyCRM — Setup Guide

## Stack
- **Frontend**: Next.js 16 (App Router), TypeScript, Tailwind CSS v4
- **Backend/DB**: Supabase (PostgreSQL + Auth + RLS)
- **Automation**: n8n (4 workflows defined in `n8n/workflows.json`)
- **Hosting**: Vercel (frontend) + Supabase Cloud

---

## 1. Create a Supabase Project

1. Go to https://supabase.com → New Project
2. Note your **Project URL** and **Anon Key** (Settings → API)

---

## 2. Configure Environment Variables

Edit `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

---

## 3. Run the Database Schema

In the Supabase dashboard → SQL Editor, run:

1. **`supabase/schema.sql`** — creates all tables, RLS policies, triggers, indexes
2. **`supabase/seed.sql`** — adds 5 sample properties (optional)

---

## 4. Create the First Admin User

In the Supabase dashboard → Authentication → Users → Add User:
- Email: `admin@yourcompany.com`
- Password: (set a password)

Then in SQL Editor:
```sql
INSERT INTO public.users (id, name, email, role, status)
SELECT id, 'Admin', 'admin@yourcompany.com', 'administrator', 'active'
FROM auth.users WHERE email = 'admin@yourcompany.com';
```

---

## 5. Start the App

```bash
npm run dev      # development  →  http://localhost:3000
npm run build    # production build
npm start        # production server
```

---

## 6. Set Up Email Reminders (Resend)

The "Send Reminders" button on `/follow-ups` and the daily `/api/cron/remind-activities` job email agents their overdue and due-today activities via [Resend](https://resend.com).

1. Sign up at resend.com and create an API key
2. Add to `.env.local`:
   ```env
   RESEND_API_KEY=re_your_key_here
   RESEND_FROM_EMAIL=RealtyCRM <onboarding@resend.dev>
   ```
3. `onboarding@resend.dev` works out of the box but only delivers to your own Resend account email. Verify a domain in Resend and update `RESEND_FROM_EMAIL` to send to your team.

If `RESEND_API_KEY` is unset, the endpoint returns 503 and the button surfaces an error instead of failing silently.

---

## 7. Set Up n8n Workflows (Automation)

1. Install n8n: https://n8n.io
2. Create a Supabase credential with your Service Role Key
3. Import workflows from `n8n/workflows.json`
4. Enable:
   - **W1** (webhook on leads INSERT)
   - **W4** (webhook on inspections UPDATE)
   - **W2** (cron: every 6h)
   - **W3** (cron: every 12h)

---

## Modules Built (MVP v1.0)

| # | Module | Route |
|---|--------|-------|
| 1 | Lead Management | `/leads` |
| 2 | Lead Assignment | Auto (round-robin on create) |
| 3 | Sales Pipeline | `/pipeline` |
| 4 | Follow-Up Management | `/follow-ups` |
| 5 | Automated Nurturing | n8n workflows |
| 6 | Property Management | `/properties` |
| 7 | Site Inspections | `/inspections` |
| 8 | Shared Dashboard | `/dashboard` |
| 9 | Email Reminders | `/follow-ups` (Send Reminders button + daily cron) |
| 10 | Property Video Uploads | `/properties/[id]` |

## Roles

| Role | Access |
|------|--------|
| Administrator | Full system access |
| Sales Manager | All leads + pipeline + team view |
| Sales Executive | Own assigned leads only |

---

*RealtyCRM v1.0 MVP · E-Tech Solutions*
