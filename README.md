# Smart Personal Todo (Hebrew RTL)

A production-ready personal Todo web application inspired by Monday.com, built with Next.js 14, Supabase, and TailwindCSS. Full Hebrew RTL interface.

## Tech Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, TailwindCSS, Shadcn/ui
- **Data**: TanStack Table v8, Recharts
- **Forms**: React Hook Form + Zod
- **Backend**: Supabase (Postgres, Auth, RLS)
- **Deployment**: Vercel

---

## Setup Instructions

### 1. Clone and Install

```bash
git clone <repo-url>
cd todo-list
npm install
```

### 2. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 3. Run the Database Schema

1. Open the **Supabase SQL Editor** (in your project dashboard).
2. Paste and run the contents of `supabase/schema.sql`.

This creates all tables, enables RLS, and sets up all policies.

### 4. Configure Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 5. Configure Supabase Auth

In your Supabase project → **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:3000` (or your production domain)
- **Redirect URLs** (add all that apply):
  - `http://localhost:3000/**`
  - `https://your-project.vercel.app/**`
  - `https://your-custom-domain.com/**`

### 6. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Deployment to Vercel

### 1. Push to GitHub

```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### 2. Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) → **New Project** → import your repo.
2. Add environment variables in Vercel dashboard:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` = `https://your-vercel-domain.vercel.app`
3. Deploy.

### 3. Update Supabase Auth After Deploy

After deploying to Vercel, update Supabase Auth settings:
- **Site URL**: `https://your-vercel-domain.vercel.app`
- Add `https://your-vercel-domain.vercel.app/**` to Redirect URLs.

---

## Routes

| Route        | Description              | Auth Required |
|--------------|--------------------------|---------------|
| `/`          | Redirects to /tasks or /login | –         |
| `/login`     | Login page               | No            |
| `/signup`    | Registration page        | No            |
| `/tasks`     | Task management table    | Yes           |
| `/dashboard` | Statistics dashboard     | Yes           |

---

## Features

- **Authentication**: Email/password via Supabase Auth
- **Tasks Table**: Monday.com-style with TanStack Table
  - Inline title editing (click to edit)
  - Inline status, priority, project, and tag editing
  - Sorting on all columns
  - Global search by title
  - Filter by status and priority
  - Pagination (10 per page)
- **Dashboard**:
  - Overall completion percentage
  - Overdue tasks count
  - Tasks by priority (Pie chart)
  - Tasks by project (Bar chart)
- **Full Hebrew RTL** interface
- **Row Level Security** — each user sees only their own data

---

## Database Schema

See `supabase/schema.sql` for the full schema including:
- `projects` — user projects
- `tasks` — tasks with status, priority, due date
- `tags` — user-defined labels
- `task_tags` — many-to-many tasks ↔ tags
- `comments` — task comments

All tables have RLS enabled.
