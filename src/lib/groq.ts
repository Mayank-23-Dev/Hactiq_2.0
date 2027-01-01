import { callActiveAI } from "./ai";

export async function callGroqAPI(
  prompt: string,
  systemPrompt: string,
  apiKey: string,
  preferredModel?: string
) {
  return callActiveAI(prompt, systemPrompt, apiKey, preferredModel);
}

function extractJsonObject(raw: string): any {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error("Failed to parse AI response");
  }
}

// 1. Natural Language Goal Entry
export async function parseNLGoal(text: string, apiKey: string) {
  const systemPrompt = `You are a goal parsing assistant. Clean up and capitalize the goal title concisely, extract its category (Health, Work, Personal, Learning, Other), and priority (low, medium, high). Return ONLY a valid JSON object with keys "title", "category", and "priority".`;
  const result = await callGroqAPI(text, systemPrompt, apiKey);
  const parsed = extractJsonObject(result);
  return {
    title: (typeof parsed.title === "string" && parsed.title.trim()) ? parsed.title.trim() : text,
    category: (typeof parsed.category === "string" && parsed.category.trim()) ? parsed.category.trim() : "Other",
    priority: (typeof parsed.priority === "string" && parsed.priority.trim()) ? parsed.priority.trim().toLowerCase() : "medium"
  };
}

// 2. Smart Auto-tag (polishes goal title + matches category & priority)
export async function autoTagGoal(
  text: string,
  categories: string[],
  priorities: string[],
  apiKey: string
): Promise<{ title: string; category: string; priority: string }> {
  const catList = categories.length > 0 ? categories.join(", ") : "Health, Work, Personal, Learning, Other";
  const prioList = priorities.length > 0 ? priorities.join(", ") : "Low, Medium, High";
  const systemPrompt = `You refine daily goals. Given a rough goal note, return ONLY a JSON object with:
- "title": a crisp, action-oriented, properly capitalized goal name (3-8 words max, preserve numbers/durations like "3 hours" or "20 pages").
- "category": exactly one value chosen from [${catList}].
- "priority": exactly one value chosen from [${prioList}].
No extra text, no markdown fences.`;
  const result = await callGroqAPI(text, systemPrompt, apiKey, "openai/gpt-oss-120b");
  const parsed = extractJsonObject(result);
  return {
    title: (typeof parsed.title === "string" && parsed.title.trim()) ? parsed.title.trim() : text,
    category: (typeof parsed.category === "string" && parsed.category.trim()) ? parsed.category.trim() : (categories[0] || "Other"),
    priority: (typeof parsed.priority === "string" && parsed.priority.trim()) ? parsed.priority.trim() : (priorities[1] || priorities[0] || "Medium")
  };
}

// Legacy helper kept for compatibility
export async function suggestCategory(title: string, apiKey: string) {
  const systemPrompt = `Categorize the following goal into exactly one of these categories: Health, Work, Personal, Learning, Other. Return ONLY the category name as a single word.`;
  const result = await callGroqAPI(title, systemPrompt, apiKey, "openai/gpt-oss-120b");
  const cleaned = result.trim().replace(/[^a-zA-Z]/g, '');
  if (["Health", "Work", "Personal", "Learning", "Other"].includes(cleaned)) return cleaned;
  return "Other";
}

// 3. Daily AI Briefing
export async function generateBriefing(recentGoals: any[], _recentMetadata: any, apiKey: string) {
  const systemPrompt = `You are a calm productivity coach. Given the user's last 7 days of goals, provide a concise 2-sentence actionable briefing. Focus only on their goals and consistency (do NOT mention mood or energy tracking). Do not use markdown formatting.`;
  const data = JSON.stringify({ goals: recentGoals });
  return await callGroqAPI(data, systemPrompt, apiKey);
}

// 4. Smart Rescheduling
export async function suggestReschedule(goalTitle: string, recentEnergy: string, apiKey: string) {
  const systemPrompt = `The user failed to complete the goal: "${goalTitle}". Their recent energy level is ${recentEnergy}. Suggest in ONE short sentence whether they should "carry forward" to today, "reprioritize", or "break down" the goal.`;
  return await callGroqAPI(goalTitle, systemPrompt, apiKey, "openai/gpt-oss-120b");
}

// 5. Auto-Reflection on Complete
export async function generateReflection(goalTitle: string, apiKey: string) {
  const systemPrompt = `The user just completed the goal: "${goalTitle}". Generate a one-sentence positive reflection or insight they might have about this.`;
  return await callGroqAPI(goalTitle, systemPrompt, apiKey, "openai/gpt-oss-120b");
}

// 6. AI Insights in Stats
export async function generateInsights(goalsData: any[], apiKey: string) {
  const systemPrompt = `Analyze this 30-day goal data. Find weak categories and provide exactly 3 bullet points with brief actionable advice to improve their completion streak.`;
  return await callGroqAPI(JSON.stringify(goalsData), systemPrompt, apiKey);
}

// 9. Goal Decomposition
export async function decomposeGoal(goalTitle: string, apiKey: string) {
  const systemPrompt = `Break down the following goal into 3-5 actionable subtasks. Return ONLY a valid JSON array of strings.`;
  const result = await callGroqAPI(goalTitle, systemPrompt, apiKey);
  try {
    return JSON.parse(result);
  } catch (e) {
    throw new Error("Failed to parse subtasks");
  }
}

// 10. Predictive Streak Alert
export async function predictStreakBreak(goalsData: any[], todayEnergy: string, apiKey: string) {
  const systemPrompt = `Based on the user's historical completion data and today's energy (${todayEnergy}), output ONLY a number from 0 to 100 representing the percentage chance they will fail their goals tomorrow and break their streak. Just the number.`;
  const result = await callGroqAPI(JSON.stringify(goalsData), systemPrompt, apiKey, "openai/gpt-oss-120b");
  return parseInt(result.replace(/[^0-9]/g, '')) || 0;
}
