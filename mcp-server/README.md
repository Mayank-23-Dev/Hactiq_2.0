# Hactiq MCP Server (Optional / Self-Hosted)

Connect **Antigravity**, **Claude Desktop**, **Cursor**, or **VS Code** directly to your own Hactiq Supabase database. Every change made over MCP syncs live to the Hactiq desktop app via Supabase Realtime.

> **Important Security Note:** The `service_role` key gives full admin access to the entire Supabase project. Only use it for **your own private self-hosted project** — never ship or share it with other users.

## 1. Install dependencies
```bash
cd mcp-server
npm install
```

## 2. Add to your AI client config
Replace the placeholders below with your own local path, Supabase project URL, `service_role` key (from **Supabase Dashboard → Project Settings → API**), and your Hactiq User ID (shown inside **Settings → AI Coach → MCP Server**).

```json
{
  "mcpServers": {
    "hactiq": {
      "command": "node",
      "args": ["<path-to-hactiq>/mcp-server/index.mjs"],
      "env": {
        "SUPABASE_URL": "<your-supabase-url>",
        "SUPABASE_SERVICE_ROLE_KEY": "<your-own-server-key>",
        "HACTIQ_USER_ID": "<your-supabase-user-uuid>"
      }
    }
  }
}
```

## Available Tools
- **Goals:** `list_goals`, `add_goal`, `toggle_goal`, `update_goal`, `delete_goal`
- **Habits & Plans:** `list_habits`, `create_habit`, `list_goal_plans`
- **Boards & Tasks:** `list_boards`, `create_board`, `list_tasks`, `create_task`, `move_task`
- **Checklists:** `list_checklists`, `create_checklist`
- **Insights:** `get_insights_summary`
