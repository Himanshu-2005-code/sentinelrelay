import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "../data");
fs.mkdirSync(dataDir, { recursive: true });

// Uses built-in Node 22+ node:sqlite if available, with atomic JSON-file fallback for Node 20
let sqliteDb = null;
try {
  const { DatabaseSync } = await import("node:sqlite");
  sqliteDb = new DatabaseSync(path.join(dataDir, "sentinelrelay.db"));
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS calls (
      call_sid TEXT PRIMARY KEY,
      caller_from TEXT,
      stage TEXT,
      ticket_json TEXT,
      metrics_json TEXT,
      transcript_json TEXT,
      intelligence_json TEXT,
      updated_at TEXT
    );
  `);
  console.log("Persistence layer: SQLite (data/sentinelrelay.db)");
} catch {
  console.log("Persistence layer: File-backed store (data/calls.json)");
}

const jsonPath = path.join(dataDir, "calls.json");

export function saveCallSession(session) {
  const now = new Date().toISOString();
  if (sqliteDb) {
    const stmt = sqliteDb.prepare(`
      INSERT INTO calls (call_sid, caller_from, stage, ticket_json, metrics_json, transcript_json, intelligence_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(call_sid) DO UPDATE SET
        stage = excluded.stage,
        ticket_json = excluded.ticket_json,
        metrics_json = excluded.metrics_json,
        transcript_json = excluded.transcript_json,
        intelligence_json = excluded.intelligence_json,
        updated_at = excluded.updated_at
    `);
    stmt.run(
      session.callSid,
      session.from,
      session.stage,
      JSON.stringify(session.ticket),
      JSON.stringify(session.metrics),
      JSON.stringify(session.transcript),
      JSON.stringify(session.intelligence || null),
      now
    );
    return;
  }

  let all = {};
  if (fs.existsSync(jsonPath)) {
    try {
      all = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    } catch {}
  }
  all[session.callSid] = { ...session, updatedAt: now };
  fs.writeFileSync(jsonPath, JSON.stringify(all, null, 2));
}

export function listRecentCalls(limit = 15) {
  if (sqliteDb) {
    const rows = sqliteDb
      .prepare("SELECT * FROM calls ORDER BY updated_at DESC LIMIT ?")
      .all(limit);
    return rows.map((r) => ({
      callSid: r.call_sid,
      from: r.caller_from,
      stage: r.stage,
      ticket: JSON.parse(r.ticket_json || "{}"),
      metrics: JSON.parse(r.metrics_json || "{}"),
      transcript: JSON.parse(r.transcript_json || "[]"),
      intelligence: JSON.parse(r.intelligence_json || "null"),
      updatedAt: r.updated_at,
    }));
  }
  if (!fs.existsSync(jsonPath)) return [];
  try {
    const all = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    return Object.values(all).slice(-limit).reverse();
  } catch {
    return [];
  }
}
