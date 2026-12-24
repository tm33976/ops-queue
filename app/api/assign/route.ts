import { runAssignment } from "../../../lib/assign.ts";
import { getDb } from "../../../lib/db.ts";

export const POST = () => Response.json(runAssignment(getDb()));
