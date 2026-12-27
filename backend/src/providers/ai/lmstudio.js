import {
  LMSTUDIO_ENDPOINT,
  AI_MODELS,
  AI_TEMPERATURE,
  AI_MAX_OUTPUT_TOKENS,
  AI_TIMEOUT_MS,
} from "../../config/constants.js";
import { buildOverallSummaryPrompt } from "./prompt.js";
import { AIError, cleanExplanation } from "./shared.js";

// Local-dev adapter. Talks to an LM Studio server on localhost.
//
// Cannot run on Vercel — serverless has no persistent local process to talk to.
// That is the whole reason the gemini adapter exists; see providers/ai/index.js.

/**
 * @param {{sections: Array<{label: string, band: string, counts?: object, metrics?: object}>}} input
 * @returns {Promise<string>}
 */
export async function generateExplanation(input) {
  const prompt = buildOverallSummaryPrompt(input);

  let res;
  try {
    res = await fetch(LMSTUDIO_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_MODELS.lmstudio,
        messages: [{ role: "user", content: prompt }],
        stream: false,
        temperature: AI_TEMPERATURE,
        max_tokens: AI_MAX_OUTPUT_TOKENS,
        reasoning_effort: "none"
      }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS.lmstudio),
    });
  } catch (err) {
    // Connection refused is the normal case when nobody has started LM Studio.
    // Say so plainly — this is the error a teammate will actually hit.
    throw new AIError(
      `lmstudio unreachable at ${LMSTUDIO_ENDPOINT}: ${err.message}`,
      {
        provider: "lmstudio",
        cause: err,
      },
    );
  }

  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 200);
    throw new AIError(`lmstudio ${res.status}: ${body}`, {
      provider: "lmstudio",
      status: res.status,
    });
  }

  const payload = await res.json().catch((err) => {
    throw new AIError(`lmstudio returned unparseable JSON: ${err.message}`, {
      provider: "lmstudio",
    });
  });

  const choice = payload?.choices?.[0];
  const text = choice?.message?.content?.trim();
  const reason = choice?.finish_reason ?? "no text in response";

  if (!text || reason === "length") {
    const hasReasoning = Boolean(choice?.message?.reasoning_content);

    // Mirrors the gemini.js diagnostic: Gemma 4 E2B enables thinking by default
    // and can burn the entire AI_MAX_OUTPUT_TOKENS cap before emitting content.
    const hint = hasReasoning
        ? ` — reasoning tokens consumed the ${AI_MAX_OUTPUT_TOKENS}-token cap; ` +
          "disable thinking in LM Studio's model config or raise AI_MAX_OUTPUT_TOKENS"
        : "";

    throw new AIError(`lmstudio returned no usable text (${reason})${hint}`, {
      provider: "lmstudio",
    });
  }

  return cleanExplanation(text, "lmstudio");
}
