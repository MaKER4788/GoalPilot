/**
 * ai/llm-client.ts — Shared LLM client supporting Google Gemini and Anthropic.
 *
 * Prefers Google Gemini when GOOGLE_API_KEY / GEMINI_API_KEY is set, otherwise
 * falls back to Anthropic when ANTHROPIC_API_KEY is set. Returns null when no
 * provider is configured so callers can use the deterministic fallback.
 * AI availability never affects core financial calculations (Plan §7).
 */

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_MODEL = 'claude-3-5-sonnet-20241022';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

async function callGemini(system: string, user: string): Promise<string | null> {
  const key = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${GEMINI_API_URL}?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${system}\n\n${user}` }] }],
        generationConfig: { maxOutputTokens: 800, temperature: 0.3 },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
  } catch {
    return null;
  }
}

async function callAnthropic(system: string, user: string): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL,
        max_tokens: 800,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.content
      ?.filter((block: { type: string }) => block.type === 'text')
      ?.map((block: { type: string; text?: string }) => block.text)
      .join('') ?? null;
  } catch {
    return null;
  }
}

/** Complete a chat turn. Tries Gemini first, then Anthropic. */
export async function complete(system: string, user: string): Promise<string | null> {
  return (await callGemini(system, user)) ?? (await callAnthropic(system, user));
}
