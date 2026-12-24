"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { SKILLS, type Agent, type Request } from "../lib/types.ts";

const REASONS = { no_matching_skill: "No agent has this skill", no_capacity: "No capacity left" };
const PRIORITY_LABELS: Record<number, string> = { 1: "1 Critical", 2: "2 High", 3: "3 Normal" };

async function api(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.errors?.join(" ") ?? "Something went wrong. Try again.");
  return body;
}

export default function Home() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("all");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    const [r, a] = await Promise.all([api("/api/requests"), api("/api/agents")]);
    setRequests(r);
    setAgents(a);
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    run(load);
  }, [load]);

  const assign = () =>
    run(async () => {
      const { assignedCount, unassignedIds, unassigned } = await api("/api/assign", { method: "POST" });
      const ids = (unassignedIds ?? unassigned.map((u: { requestId: string }) => u.requestId)).join(", ");
      setMessage(`Assigned ${assignedCount}. ${ids ? `Still unassigned: ${ids}.` : "Nothing left over."}`);
      await load();
    });

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run(async () => {
      const created = await api("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, priority: Number(data.priority), effortPoints: Number(data.effortPoints) }),
      });
      form.reset();
      setMessage(`Added ${created.id}.`);
      await load();
    });
  }

  const visible = requests.filter(
    (r) =>
      (priority === "all" || r.priority === Number(priority)) &&
      (status === "all" || (status === "assigned") === Boolean(r.agentId)),
  );

  return (
    <main>
      <header>
        <h1>Ops Queue</h1>
        <button onClick={assign} disabled={busy}>Run assignment</button>
      </header>

      <p role="status">{busy ? "Working…" : message}</p>
      {error && <p role="alert">{error}</p>}

      <ul className="agents">
        {agents.map((a) => {
          const used = requests.filter((r) => r.agentId === a.id).reduce((sum, r) => sum + r.effortPoints, 0);
          return (
            <li key={a.id}>
              <strong>{a.name}</strong> <span>{a.skills.join(", ")}</span>
              <meter min={0} max={a.capacityPoints} value={used} aria-label={`${a.name} workload`} />
              <span>{used} of {a.capacityPoints} points used</span>
            </li>
          );
        })}
      </ul>

      <form onSubmit={add}>
        <label className="wide">Title<input name="title" required minLength={3} maxLength={120} /></label>
        <label>Priority
          <select name="priority" defaultValue="2">{[1, 2, 3].map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}</select>
        </label>
        <label>Skill
          <select name="skill">{SKILLS.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        <label>Effort<input name="effortPoints" type="number" min={1} max={5} defaultValue={1} required /></label>
        <button disabled={busy}>Add request</button>
      </form>

      <div className="filters">
        <label>Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="all">All</option>
            {[1, 2, 3].map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </select>
        </label>
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {["all", "assigned", "unassigned"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>

      <table>
        <thead>
          <tr><th>Request</th><th>Priority</th><th>Skill</th><th>Effort</th><th>Assignment</th></tr>
        </thead>
        <tbody>
          {visible.map((r) => (
            <tr key={r.id} className={`p${r.priority}`}>
              <td>{r.id} {r.title}</td>
              <td data-label="Priority">{PRIORITY_LABELS[r.priority]}</td>
              <td data-label="Skill">{r.skill}</td>
              <td data-label="Effort">{r.effortPoints}</td>
              <td data-label="Assignment">
                {agents.find((a) => a.id === r.agentId)?.name ?? (r.reason ? REASONS[r.reason] : "Waiting")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!busy && !visible.length && <p>No requests match these filters.</p>}
    </main>
  );
}
