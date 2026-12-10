/**
 * Safely parses JSON from fetch() responses so Vercel 500/504 plain-text or HTML
 * error pages (e.g. "An error occurred with this application") never crash the UI
 * with an unhelpful `Unexpected token 'A' ... is not valid JSON` error.
 */
export async function readApiJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const rawText = await res.text();
  if (!rawText) {
    if (!res.ok) {
      throw new Error(
        `Server returned HTTP ${res.status} (${res.statusText || "Error"}) with an empty response.`
      );
    }
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    const snippet = rawText
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);

    if (
      res.status === 504 ||
      /timed?\s*out|FUNCTION_INVOCATION_TIMEOUT|504\s*Gateway/i.test(rawText)
    ) {
      throw new Error(
        "AI generation timed out on Vercel (HTTP 504). Please click retry once, or switch your primary AI provider in Settings."
      );
    }

    throw new Error(
      `Server returned non-JSON response (HTTP ${res.status}): ${snippet || res.statusText || "Unexpected server error"}`
    );
  }
}
