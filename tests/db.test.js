import test from "node:test";
import assert from "node:assert/strict";
import { saveCallSession, listRecentCalls } from "../src/db.js";

function makeSession(sid) {
  return {
    callSid: sid,
    from: "+919876543210",
    stage: "INTAKE",
    ticket: { issue: "Smoke in stairwell", location: "Tower B, Sector 44", urgency: "HIGH" },
    metrics: { turns: 2, interruptions: 1, blockedAttempts: 0, ttftMs: 410, lastLatencyMs: 900 },
    transcript: [{ role: "caller", text: "there is smoke" }],
    intelligence: null,
  };
}

test("saveCallSession then listRecentCalls returns the session with fields intact", () => {
  const sid = `TEST-${Date.now()}-a`;
  saveCallSession(makeSession(sid));
  const found = listRecentCalls(50).find((c) => c.callSid === sid);
  assert.ok(found, "saved session should be listed");
  assert.equal(found.stage, "INTAKE");
  assert.equal(found.ticket.issue, "Smoke in stairwell");
  assert.equal(found.metrics.turns, 2);
});

test("saving the same callSid again updates in place rather than duplicating", () => {
  const sid = `TEST-${Date.now()}-b`;
  const session = makeSession(sid);
  saveCallSession(session);

  session.stage = "DISPATCHED";
  session.ticket = { ...session.ticket, confirmed: true };
  saveCallSession(session);

  const matches = listRecentCalls(100).filter((c) => c.callSid === sid);
  assert.equal(matches.length, 1, "no duplicate rows for the same call");
  assert.equal(matches[0].stage, "DISPATCHED");
});

test("listRecentCalls respects the limit argument", () => {
  for (let i = 0; i < 3; i++) saveCallSession(makeSession(`TEST-${Date.now()}-lim-${i}`));
  assert.ok(listRecentCalls(2).length <= 2);
});
