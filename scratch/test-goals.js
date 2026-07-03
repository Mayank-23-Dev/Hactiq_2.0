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
  const testId = "g_test_" + Date.now();
  console.log("1. Inserting active goal...");
  const { data: iData, error: iError } = await supabase.from("goals").insert({
    id: testId,
    user_id: userUid,
    title: "Test Archival Goal",
    category: "Work",
    priority: "medium",
    completed: false,
    date: "2026-07-04",
    status: "todo"
  }).select();

  if (iError) {
    console.error("Insert error:", iError);
    return;
  }
  console.log("Inserted:", iData);

  console.log("2. Archiving goal...");
  const { data: uData, error: uError } = await supabase.from("goals").update({
    status: "archived"
  }).eq("id", testId).select();

  if (uError) {
    console.error("Update error:", uError);
    return;
  }
  console.log("Updated (Archived):", uData);

  console.log("3. Querying archived goals...");
  const { data: sData, error: sError } = await supabase.from("goals").select("*").eq("status", "archived");
  if (sError) {
    console.error("Select error:", sError);
  } else {
    console.log("Archived goals in database:", sData);
  }

  // Cleanup
  console.log("4. Cleaning up...");
  await supabase.from("goals").delete().eq("id", testId);
}
main();
