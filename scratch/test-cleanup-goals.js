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
  console.log("Cleaning up mock goals...");
  const { data, error } = await supabase.from("goals").delete().like("id", "g_test_%");
  if (error) {
    console.error("Cleanup error:", error);
  } else {
    console.log("Cleaned up successfully!");
  }
}
main();
