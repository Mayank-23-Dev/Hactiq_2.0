import { createClient } from "@supabase/supabase-js";
import fs from "fs";

// Read .env file
const envContent = fs.readFileSync(".env", "utf8");
const env = {};
envContent.split("\n").forEach(line => {
  const parts = line.split("=");
  if (parts.length >= 2) {
    env[parts[0].trim()] = parts.slice(1).join("=").trim();
  }
});

const supabaseUrl = env.VITE_SUPABASE_URL;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkTable(name) {
  const { data, error, count } = await supabase.from(name).select("*", { count: "exact" });
  if (error) {
    console.error(`Error querying ${name}:`, error.message);
  } else {
    console.log(`Table ${name} has ${count} rows.`);
  }
}

async function main() {
  const tables = [
    "profiles",
    "workspaces",
    "boards",
    "columns",
    "tasks",
    "goals",
    "streak_goals",
    "checklists"
  ];
  for (const table of tables) {
    await checkTable(table);
  }
}
main();
