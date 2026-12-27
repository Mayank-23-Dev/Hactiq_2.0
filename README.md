# Hactiq 2.0

> **Collaborative goal, streak, and Kanban workspace tracker.**

Organize personal and team goals with workspaces, Kanban boards, streak tracking, checklists, reusable goal templates, activity logs, and shareable public/read-only board views.

---

## Key Features

- **Workspaces & Kanban Boards:** Multi-workspace organization with draggable columns, tasks, comments, and board member roles.
- **Goals, Streaks & Templates:** Daily/long-term goals, streak tracking, day metadata, and shareable goal templates.
- **Collaboration & Sharing:** Join boards via invite links, view public dashboards, and track team activity.
- **Checklists, Archive & Stats:** Built-in checklists, archive view, notifications, and analytics charts (`recharts`).
- **Dark / Light Theme:** Responsive sidebar layout with dark/light mode toggle.

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, Radix UI / shadcn/ui, Lucide Icons, Recharts, `dnd-kit`
- **Backend / Auth:** Supabase (PostgreSQL schema & RLS migrations), Firebase

## Database Setup

SQL schema and migration scripts are included in the repository root:
- `supabase_schema.sql`
- `supabase_migration_collaboration.sql`
- `supabase_dashboard_shares_migration.sql`
- `supabase_grant_permissions.sql`

## Local Development

```bash
git clone https://github.com/Mayank-23-Dev/Hactiq_2.0.git
cd Hactiq_2.0
npm install
npm run dev
```

## License

MIT — see [LICENSE](LICENSE).
