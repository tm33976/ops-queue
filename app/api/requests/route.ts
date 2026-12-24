import { getDb, insertRequest, listRequests } from "../../../lib/db.ts";
import { validateRequest } from "../../../lib/validate.ts";

export const dynamic = "force-dynamic";

export const GET = () => Response.json(listRequests(getDb()));

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ errors: ["Body is not valid JSON."] }, { status: 400 });
  }
  const result = validateRequest(body);
  if ("errors" in result) return Response.json(result, { status: 400 });

  const db = getDb();
  const id = insertRequest(db, result.data);
  return Response.json(listRequests(db).find((r) => r.id === id), { status: 201 });
}
