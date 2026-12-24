export const SKILLS = ["api", "ui", "data", "security"] as const;
export type Skill = (typeof SKILLS)[number];

export type Agent = { id: string; name: string; skills: Skill[]; capacityPoints: number };

export type NewRequest = { title: string; priority: number; skill: Skill; effortPoints: number };

export type Request = NewRequest & {
  id: string;
  createdAt: string;
  agentId: string | null;
  reason: "no_matching_skill" | "no_capacity" | null;
};
