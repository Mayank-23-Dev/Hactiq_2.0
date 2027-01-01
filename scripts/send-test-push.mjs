// scripts/send-test-push.mjs
// Test script to send a Web Push notification to all subscriptions in Supabase
// Run with: npm run send-push [optional-user-id] [optional-message]

import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../.env");

// Parse .env manually without external dependencies
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [key, ...values] = trimmed.split("=");
    if (key && !process.env[key.trim()]) {
      process.env[key.trim()] = values.join("=").trim();
    }
  }
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const VAPID_PUBLIC_KEY = process.env.VITE_VAPID_PUBLIC_KEY || "BPSUZegd3gp1gvUjNXXVk2egyR-u0UB237mX3WNcplZYthY_1OXFrw-yhKPQeGsTn3HIamsbb8z-cuiqwObmCtw";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const VAPID_SUBJECT = "mailto:support@hactiq.com";

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Missing Supabase credentials in .env");
  process.exit(1);
}

if (!VAPID_PRIVATE_KEY) {
  console.error("Missing VAPID_PRIVATE_KEY in environment / .env");
  process.exit(1);
}

setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  const targetUserId = process.argv[2] || null;
  const customMessage = process.argv[3] || "Time check! Keep pushing towards your goals today! 🚀";

  console.log("Fetching subscriptions from Supabase push_subscriptions...");
  let query = supabase.from("push_subscriptions").select("*");
  if (targetUserId) {
    query = query.eq("user_id", targetUserId);
  }

  const { data: subs, error } = await query;
  if (error) {
    console.error("Supabase query error:", error.message);
    if (error.message.includes("Could not find the table") || error.message.includes("does not exist") || error.code === "42P01" || error.code === "PGRST204") {
      console.log("\n⚠️ Table 'public.push_subscriptions' has not been created in your Supabase project yet.");
      console.log("👉 Run the SQL in 'supabase_push_subscriptions.sql' in your Supabase Dashboard SQL Editor to initialize it!");
    }
    process.exitCode = 1;
    return;
  }

  if (!subs || subs.length === 0) {
    console.log("No subscriptions found in push_subscriptions table.");
    console.log("Make sure you enable Push Notifications in Hactiq Settings first!");
    return;
  }

  console.log(`Found ${subs.length} push subscription(s). Sending push notifications...`);

  const payload = JSON.stringify({
    title: "Hactiq Reminder",
    body: customMessage,
    url: "/",
    icon: "/favicon/web-app-manifest-192x192.png",
    badge: "/favicon/favicon-96x96.png",
    tag: "hactiq-reminder-" + Date.now(),
  });

  let sent = 0;
  for (const sub of subs) {
    try {
      const pushConfig = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
      };
      await sendNotification(pushConfig, payload);
      console.log(`[OK] Push delivered to ${sub.endpoint.slice(0, 45)}... (User: ${sub.user_id})`);
      sent++;
    } catch (err) {
      console.error(`[ERR] Failed delivering to ${sub.endpoint.slice(0, 45)}:`, err.message);
      if (err.statusCode === 410 || err.statusCode === 404) {
        console.log(`Pruning expired subscription: ${sub.id}`);
        await supabase.from("push_subscriptions").delete().eq("id", sub.id);
      }
    }
  }

  console.log(`\nDone! Successfully delivered ${sent}/${subs.length} push notifications.`);
}

main();
