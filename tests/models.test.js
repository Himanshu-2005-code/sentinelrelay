import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPreferredModels,
  filterFlashModels,
  resolveModelChain,
  isRetriableModelError,
  generateWithFallback,
} from "../src/models.js";

test("buildPreferredModels puts an env override first and drops empties", () => {
  const chain = buildPreferredModels({ GEMINI_MODEL: "gemini-custom-flash" });
  assert.equal(chain[0], "gemini-custom-flash");
  assert.ok(chain.length >= 2);
  assert.ok(!chain.includes(undefined));
});

test("buildPreferredModels omits the override slot when GEMINI_MODEL is unset", () => {
  const chain = buildPreferredModels({});
  assert.ok(chain.every(Boolean));
  assert.ok(chain.includes("gemini-3.5-flash-lite"));
});

test("filterFlashModels keeps only flash/hydrogen-class ids", () => {
  const kept = filterFlashModels(["gemini-3.5-flash-lite", "gemini-4-hydrogen", "gemini-3-pro", "embedding-001"]);
  assert.deepEqual(kept, ["gemini-3.5-flash-lite", "gemini-4-hydrogen"]);
});

test("resolveModelChain preserves preference order, then appends extras, de-duplicated", () => {
  const preferred = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-missing"];
  const available = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-9-flash-new"];
  const chain = resolveModelChain(preferred, available);
  assert.deepEqual(chain, ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-9-flash-new"]);
});

test("resolveModelChain falls back to the preferred list when nothing is discoverable", () => {
  const preferred = ["gemini-3.5-flash-lite"];
  assert.deepEqual(resolveModelChain(preferred, []), preferred);
  assert.deepEqual(resolveModelChain(preferred, undefined), preferred);
});

test("isRetriableModelError is true for 404/429/503 and 'not found', false otherwise", () => {
  assert.equal(isRetriableModelError({ status: 404 }), true);
  assert.equal(isRetriableModelError({ code: 429 }), true);
  assert.equal(isRetriableModelError({ status: 503 }), true);
  assert.equal(isRetriableModelError({ message: "Model not found" }), true);
  assert.equal(isRetriableModelError({ status: 400 }), false);
  assert.equal(isRetriableModelError({ message: "invalid api key" }), false);
});

test("generateWithFallback advances past a 404 model to the next one", async () => {
  const tried = [];
  const result = await generateWithFallback(["a", "b", "c"], async (model) => {
    tried.push(model);
    if (model === "a") throw { status: 404, message: "not found" };
    return `ok:${model}`;
  });
  assert.equal(result, "ok:b");
  assert.deepEqual(tried, ["a", "b"]);
});

test("generateWithFallback throws immediately on a non-retriable error", async () => {
  const tried = [];
  await assert.rejects(
    generateWithFallback(["a", "b"], async (model) => {
      tried.push(model);
      throw { status: 400, message: "bad request" };
    })
  );
  assert.deepEqual(tried, ["a"], "must not try the next model after a hard failure");
});

test("generateWithFallback throws the last error when the whole chain is exhausted", async () => {
  await assert.rejects(
    generateWithFallback(["a", "b"], async () => {
      throw { status: 503, message: "overloaded" };
    }),
    (err) => err.status === 503
  );
});

test("generateWithFallback throws when given an empty chain", async () => {
  await assert.rejects(generateWithFallback([], async () => "never"));
});
