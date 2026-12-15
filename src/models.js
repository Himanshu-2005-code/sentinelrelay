// Gemini model-selection + fallback logic.
// Extracted from the live turn loop so it is unit-testable in isolation.
// This is the safeguard that stops a single hardcoded model (e.g. a 404 on
// one model name) from taking the whole agent down mid-call.

export function buildPreferredModels(env = process.env) {
  return [
    env.GEMINI_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-4-hydrogen",
    "gemini-3-flash-preview",
  ].filter(Boolean);
}

// Keep only fast/cheap models we are willing to run on a live call.
export function filterFlashModels(ids = []) {
  return ids.filter((id) => id.includes("flash") || id.includes("hydrogen"));
}

// Preferred models we can actually see come first (in preference order),
// then any other available flash-class models, de-duplicated.
export function resolveModelChain(preferred = [], available = []) {
  if (!available || available.length === 0) return [...preferred];
  const matched = preferred.filter((p) => available.includes(p));
  const extras = available.filter((a) => !matched.includes(a));
  return [...new Set([...matched, ...extras])];
}

// A model error is retriable (try the next model) only for transient / not-found
// conditions. Anything else (bad request, auth) should fail fast.
export function isRetriableModelError(err) {
  const status = err?.status || err?.code;
  return (
    status === 404 ||
    status === 429 ||
    status === 503 ||
    String(err?.message || "").toLowerCase().includes("not found")
  );
}

// Walk the chain, calling invoke(model) until one succeeds. Retriable errors
// advance to the next model; a non-retriable error throws immediately; if the
// whole chain is exhausted, the last error is thrown.
export async function generateWithFallback(models = [], invoke) {
  let lastErr;
  for (const model of models) {
    try {
      return await invoke(model);
    } catch (err) {
      lastErr = err;
      if (isRetriableModelError(err)) continue;
      throw err;
    }
  }
  throw lastErr || new Error("No models available in fallback chain");
}
