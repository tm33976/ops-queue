import { SKILLS, type NewRequest } from "./types.ts";

export function validateRequest(body: unknown): { data: NewRequest } | { errors: string[] } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { errors: ["Body must be a JSON object."] };
  }
  const { title, priority, skill, effortPoints } = body as Record<string, any>;
  const name = typeof title === "string" ? title.trim() : "";
  const errors: string[] = [];

  if (name.length < 3 || name.length > 120) errors.push("Title must be 3 to 120 characters.");
  if (![1, 2, 3].includes(priority)) errors.push("Priority must be 1, 2 or 3.");
  if (!SKILLS.includes(skill)) errors.push(`Skill must be one of: ${SKILLS.join(", ")}.`);
  if (!Number.isInteger(effortPoints) || effortPoints < 1 || effortPoints > 5) errors.push("Effort must be a whole number from 1 to 5.");

  return errors.length ? { errors } : { data: { title: name, priority, skill, effortPoints } };
}
