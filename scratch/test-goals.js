import { createClient } from "@supabase/supabase-js";
import fs from "fs";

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

const userUid = "RWfmh08rg9cKdr5rmxNG23zI29l2";

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    headers: {
      "x-user-id": userUid
    }
  }
});

async function main() {
  console.log("Testing insert into goals table...");
  const mockGoal = {
    id: "g_test_" + Date.now(),
    user_id: userUid,
    title: "Test Goal from node",
    category: "Work",
    priority: "medium",
    completed: false,
    date: "2026-07-04",
    status: "todo",
    created_at: new Date().toISOString()
  };

  const { data, error } = await supabase.from("goals").insert(mockGoal).select();
  if (error) {
    console.error("Error inserting goal:", error);
  } else {
    console.log("Success! Inserted goal:", data);
  }
}
main();
