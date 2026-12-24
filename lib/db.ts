import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Agent, NewRequest, Request, Skill } from "./types.ts";

import seed from "../seed.json" with { type: "json" };

export function openDb(path = process.env.DB_PATH ?? "data/ops.db") {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY, name TEXT, skills TEXT, capacityPoints INTEGER
    );
    CREATE TABLE IF NOT EXISTS requests (
      num INTEGER PRIMARY KEY, title TEXT, priority INTEGER, skill TEXT,
      effortPoints INTEGER, createdAt TEXT, agentId TEXT REFERENCES agents(id), reason TEXT
    );
  `);

  if (!db.prepare("SELECT 1 FROM agents").get()) {
    const addAgent = db.prepare("INSERT INTO agents VALUES (?, ?, ?, ?)");
    db.exec("BEGIN");
    for (const a of seed.agents) {
      addAgent.run(a.id, a.name, a.skills.join(","), a.capacityPoints);
    }
    for (const r of seed.requests) {
      insertRequest(db, r as NewRequest, r.createdAt, Number(r.id.slice(1)));
    }
    db.exec("COMMIT");
  }
  return db;
}

export function insertRequest(
  db: DatabaseSync,
  r: NewRequest,
  createdAt = new Date().toISOString(),
  num: number | null = null,
) {
  const result = db
    .prepare("INSERT INTO requests (num, title, priority, skill, effortPoints, createdAt) VALUES (?, ?, ?, ?, ?, ?)")
    .run(num, r.title, r.priority, r.skill, r.effortPoints, createdAt);
  return `R${result.lastInsertRowid}`;
}

export function listRequests(db: DatabaseSync): Request[] {
  const rows = db.prepare("SELECT * FROM requests ORDER BY num").all();
  return rows.map(({ num, ...row }) => ({ id: `R${num}`, ...row }) as Request);
}

export function listAgents(db: DatabaseSync): Agent[] {
  const rows = db.prepare("SELECT * FROM agents ORDER BY id").all();
  return rows.map((row) => ({ ...row, skills: String(row.skills).split(",") as Skill[] }) as Agent);
}

let shared: DatabaseSync | undefined;
export const getDb = () => (shared ??= openDb());
