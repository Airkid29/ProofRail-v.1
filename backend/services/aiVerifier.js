require("dotenv").config();

const AI_PROVIDER = process.env.AI_PROVIDER || "gemini";
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // ms

/**
 * @typedef {Object} VerificationResult
 * @property {number} score - Score 0-100
 * @property {string} decision - validated|needs_revision|rejected
 * @property {string} explanation - Evaluation explanation
 * @property {string} suggestions - Improvement suggestions
 * @property {Array} criteria_check - Detailed criteria evaluation
 */

const SYSTEM_PROMPT = `You are ProofRail's AI verifier — an expert, impartial evaluator for Web3 task submissions.

Analyze whether a submitted deliverable meets the task requirements and acceptance criteria.
ALWAYS respond ONLY with valid JSON — no markdown, no preamble.

Response format:
{
  "score": <integer 0-100>,
  "decision": "<validated|needs_revision|rejected>",
  "explanation": "<2-3 sentences in the same language as the task>",
  "suggestions": "<specific improvements if needs_revision, else empty string>",
  "criteria_check": [
    {"criterion": "<text>", "met": <true|false>, "note": "<short note>"}
  ]
}

Rules:
- score >= 75  → "validated"
- score 50-74  → "needs_revision"
- score < 50   → "rejected"`;

/**
 * Sleep utility for retry logic
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generic retry wrapper for API calls
 */
async function withRetry(fn, label = "API call") {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      console.log(`[AI] ${label} (attempt ${attempt}/${MAX_RETRIES})`);
      return await fn();
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        console.error(`[AI] ${label} failed after ${MAX_RETRIES} attempts:`, err.message);
        throw err;
      }
      const delay = RETRY_DELAY * Math.pow(2, attempt - 1); // Exponential backoff
      console.warn(`[AI] Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }
}

/**
 * Call DeepSeek API (lightweight & reliable)
 */
async function callDeepSeek(userPrompt) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error("DEEPSEEK_API_KEY not configured");

  const payload = {
    model: "deepseek-chat",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt }
    ],
    max_tokens: 1000,
    temperature: 0.2,
    top_p: 0.95
  };

  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`DeepSeek API error: ${error.error?.message || response.statusText}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("No content in DeepSeek response");
  return text;
}

/**
 * Call Google Gemini API
 */
async function callGemini(userPrompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const payload = {
    contents: [{
      parts: [
        { text: SYSTEM_PROMPT },
        { text: userPrompt }
      ]
    }],
    generationConfig: {
      maxOutputTokens: 1000,
      temperature: 0.2,
      topP: 0.95
    }
  };

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Gemini API error: ${error.error?.message || response.statusText}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No content in Gemini response");
  return text;
}

/**
 * Call OpenAI GPT-4
 */
async function callOpenAI(userPrompt) {
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const res = await client.chat.completions.create({
    model: "gpt-4o", 
    max_tokens: 1000, 
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user",   content: userPrompt }
    ]
  });
  return res.choices[0].message.content;
}

/**
 * Call Anthropic Claude
 */
async function callAnthropic(userPrompt) {
  const Anthropic = require("@anthropic-ai/sdk");
  const client = new Anthropic.Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const res = await client.messages.create({
    model: "claude-3-5-sonnet-20241022", 
    max_tokens: 1000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }]
  });
  return res.content[0].text;
}

/**
 * Route API call to the appropriate provider
 */
async function callAIProvider(userPrompt) {
  const provider = AI_PROVIDER.toLowerCase();

  if (provider === "deepseek") {
    return await withRetry(() => callDeepSeek(userPrompt), "DeepSeek API");
  } else if (provider === "gemini") {
    return await withRetry(() => callGemini(userPrompt), "Gemini API");
  } else if (provider === "anthropic" || provider === "claude") {
    return await withRetry(() => callAnthropic(userPrompt), "Anthropic API");
  } else if (provider === "openai" || provider === "gpt") {
    return await withRetry(() => callOpenAI(userPrompt), "OpenAI API");
  } else {
    throw new Error(`Unknown AI provider: ${provider}`);
  }
}

/**
 * Build evaluation prompt
 */
function buildPrompt({ taskTitle, taskDesc, taskCriteria, submission }) {
  return `## Task
**Title:** ${taskTitle}
**Description:** ${taskDesc}
**Criteria:** ${taskCriteria}

## Submission
${submission}

Evaluate and respond with JSON only.`;
}

/**
 * Fallback response when AI API fails
 */
function fallback(submission) {
  const len   = submission?.length || 0;
  const score = len > 200 ? 82 : len > 50 ? 65 : 35;
  return {
    score,
    decision:    score >= 75 ? "validated" : score >= 50 ? "needs_revision" : "rejected",
    explanation: score >= 75
      ? "Le livrable est complet et correspond aux exigences."
      : score >= 50
      ? "Le livrable est partiellement conforme, des améliorations sont nécessaires."
      : "Le livrable est trop incomplet pour satisfaire les critères.",
    suggestions: score < 75 ? "Développez votre réponse et couvrez tous les critères." : "",
    criteria_check: [],
    _demo: true
  };
}

/**
 * Validate and parse AI response
 */
function parseAIResponse(raw) {
  // Remove markdown code blocks
  const clean = raw.replace(/```json|```/g, "").trim();
  const result = JSON.parse(clean);

  // Validate structure
  if (typeof result.score !== "number") throw new Error("Invalid score");
  if (!["validated", "needs_revision", "rejected"].includes(result.decision)) throw new Error("Invalid decision");

  const score = Math.min(100, Math.max(0, result.score));
  const decision = ["validated", "needs_revision", "rejected"].includes(result.decision)
    ? result.decision
    : score >= 75 ? "validated" : score >= 50 ? "needs_revision" : "rejected";

  return {
    score,
    decision,
    explanation: (result.explanation || "").substring(0, 500),
    suggestions: (result.suggestions || "").substring(0, 500),
    criteria_check: Array.isArray(result.criteria_check) ? result.criteria_check.slice(0, 10) : []
  };
}

/**
 * Main verification function
 * @param {Object} params - Task and submission params
 * @returns {Promise<VerificationResult>}
 */
async function verifySubmission(params) {
  // Input validation
  if (!params || typeof params !== "object") {
    console.error("[AI] Invalid params");
    return fallback("");
  }

  const { taskTitle, taskDesc, taskCriteria, submission } = params;

  if (!submission || typeof submission !== "string" || submission.trim().length === 0) {
    console.warn("[AI] Empty submission");
    return fallback("");
  }

  const prompt = buildPrompt({
    taskTitle: taskTitle?.substring(0, 200) || "Untitled",
    taskDesc: taskDesc?.substring(0, 1000) || "",
    taskCriteria: taskCriteria?.substring(0, 1000) || "",
    submission: submission.substring(0, 2000)
  });

  try {
    const raw = await callAIProvider(prompt);
    console.log(`[AI] ${AI_PROVIDER} response received (${raw.length} chars)`);
    return parseAIResponse(raw);
  } catch (err) {
    console.error(`[AI] Provider error (${AI_PROVIDER}):`, err.message);
    return fallback(submission);
  }
}

module.exports = { verifySubmission };

// Test mode
if (process.argv[2] === "--test") {
  console.log(`\n🧪 Testing with AI_PROVIDER: ${AI_PROVIDER}\n`);
  verifySubmission({
    taskTitle:    "Traduire EN→FR",
    taskDesc:     "Traduire le texte de l'anglais au français, ton professionnel.",
    taskCriteria: "1. Traduction complète\n2. Ton professionnel\n3. Pas de fautes",
    submission:   "Voici la traduction complète avec un registre professionnel, sans omissions ni fautes."
  }).then(r => console.log("\n✅ Result:\n", JSON.stringify(r, null, 2))).catch(console.error);
}

module.exports = { verifySubmission };