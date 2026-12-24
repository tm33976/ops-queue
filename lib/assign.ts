import type { DatabaseSync } from "node:sqlite";
import { listAgents, listRequests } from "./db.ts";

export function runAssignment(db: DatabaseSync) {
  // lock before reading so two runs can't spend the same capacity
  db.exec("BEGIN IMMEDIATE");
  try {
    const requests = listRequests(db);
    const agents = listAgents(db);

    // capacity left = total capacity minus work already assigned
    const left = new Map(agents.map((a) => [a.id, a.capacityPoints]));
    for (const r of requests) {
      if (r.agentId) left.set(r.agentId, left.get(r.agentId)! - r.effortPoints);
    }

    const pending = requests
      .filter((r) => !r.agentId)
      .sort(
        (a, b) =>
          a.priority - b.priority ||
          a.createdAt.localeCompare(b.createdAt) ||
          Number(a.id.slice(1)) - Number(b.id.slice(1)),
      );

    const update = db.prepare("UPDATE requests SET agentId = ?, reason = ? WHERE num = ?");
    const assigned: { requestId: string; agentId: string }[] = [];
    const unassigned: { requestId: string; reason: string }[] = [];

    for (const r of pending) {
      const skilled = agents.filter((a) => a.skills.includes(r.skill));
      // most capacity left wins, then lowest agent id
      const best = skilled
        .filter((a) => left.get(a.id)! >= r.effortPoints)
        .sort((a, b) => left.get(b.id)! - left.get(a.id)! || a.id.localeCompare(b.id))[0];
      const reason = best ? null : skilled.length ? "no_capacity" : "no_matching_skill";

      update.run(best?.id ?? null, reason, Number(r.id.slice(1)));
      if (best) {
        left.set(best.id, left.get(best.id)! - r.effortPoints);
        assigned.push({ requestId: r.id, agentId: best.id });
      } else {
        unassigned.push({ requestId: r.id, reason: reason! });
      }
    }

    db.exec("COMMIT");
    return {
      assignedCount: assigned.length,
      unassignedIds: unassigned.map((item) => item.requestId),
      assigned,
      unassigned,
    };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
