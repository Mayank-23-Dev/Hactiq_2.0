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
  console.log("Checking checklists in database...");
  const { data, error } = await supabase.from("checklists").select("*");
  if (error) {
    console.error("Error querying checklists:", error);
  } else {
    console.log("Checklists in database:", data);
  }
}
main();
