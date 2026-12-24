import assert from "node:assert/strict";
import { test } from "node:test";
import { runAssignment } from "../lib/assign.ts";
import { insertRequest, listRequests, openDb } from "../lib/db.ts";
import { validateRequest } from "../lib/validate.ts";

const find = (db: ReturnType<typeof openDb>, id: string) => listRequests(db).find((r) => r.id === id)!;

test("assigns the seed data in priority order", () => {
  const { assignedCount, assigned, unassigned, unassignedIds } = runAssignment(openDb(":memory:"));
  assert.equal(assignedCount, 6);
  assert.deepEqual(assigned.map((a) => `${a.requestId}:${a.agentId}`),
    ["R101:A2", "R103:A3", "R102:A1", "R107:A1", "R104:A2", "R109:A2"]);
  assert.deepEqual(unassignedIds, ["R105", "R106", "R108"]);
  assert.deepEqual(unassigned.map((u) => u.requestId), ["R105", "R106", "R108"]);
});

test("explains why a request is left over", () => {
  const db = openDb(":memory:");
  runAssignment(db);
  assert.equal(find(db, "R105").reason, "no_matching_skill");
  assert.equal(find(db, "R106").reason, "no_capacity");
});

test("breaks a tie with the lowest agent id", () => {
  const db = openDb(":memory:");
  db.exec("DELETE FROM requests; UPDATE agents SET capacityPoints = 4");
  const id = insertRequest(db, { title: "Tie", priority: 1, skill: "api", effortPoints: 1 });
  runAssignment(db);
  assert.equal(find(db, id).agentId, "A1");
});

test("running twice changes nothing", () => {
  const db = openDb(":memory:");
  runAssignment(db);
  const before = listRequests(db);
  assert.equal(runAssignment(db).assignedCount, 0);
  assert.deepEqual(listRequests(db), before);
});

test("rejects bad input", () => {
  for (const body of [null, [], "x", { title: "ab", priority: "1", skill: "ops", effortPoints: 1.5 }]) {
    assert.ok("errors" in validateRequest(body));
  }
});
