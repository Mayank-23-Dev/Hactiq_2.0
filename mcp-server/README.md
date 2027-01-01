# Hactiq MCP Server

Connect **Antigravity**, **Claude Desktop**, **Cursor**, or **VS Code** directly to your live Hactiq desktop database. Every change made over MCP syncs instantly to the Hactiq app via Supabase Realtime.

## 1. Install dependencies
```bash
cd mcp-server
npm install
```

## 2. Add to your AI client config
Copy the ready-to-use JSON snippet directly from **Hactiq → Settings → AI Coach → MCP Server** (your `HACTIQ_USER_ID` is already prefilled!).

Example for Claude Desktop (`%APPDATA%\Claude\claude_desktop_config.json`) or Antigravity MCP config:
```json
{
  "mcpServers": {
    "hactiq": {
      "command": "node",
      "args": ["D:/Dev Projects/Hactiq/mcp-server/index.mjs"],
      "env": {
        "SUPABASE_URL": "https://cjqjwgqmbwmztwylrpep.supabase.co",
        "SUPABASE_SERVICE_ROLE_KEY": "YOUR_SUPABASE_SERVICE_ROLE_KEY",
        "HACTIQ_USER_ID": "YOUR_SUPABASE_USER_UUID"
      }
    }
  }
}
```

> Never commit your `SUPABASE_SERVICE_ROLE_KEY` to Git. Get it from **Supabase Dashboard → Project Settings → API → `service_role`**.

## Available Tools
- **Goals:** `list_goals`, `add_goal`, `toggle_goal`, `update_goal`, `delete_goal`
- **Habits & Plans:** `list_habits`, `create_habit`, `list_goal_plans`
- **Boards & Tasks:** `list_boards`, `create_board`, `list_tasks`, `create_task`, `move_task`
- **Checklists:** `list_checklists`, `create_checklist`
- **Insights:** `get_insights_summary`
