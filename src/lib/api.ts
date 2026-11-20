import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";
import { UnauthorizedError } from "./user";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Wraps a route handler: zod / auth / http errors become JSON 4xx, the rest 500. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      unstable_rethrow(e); // let Next's internal signals (prerender bailout, redirects) through
      if (e instanceof z.ZodError) {
        const first = e.issues[0];
        const where = first?.path.length ? `${first.path.join(".")}: ` : "";
        // `error` is shown to users in toasts; full detail stays in `issues` for API clients.
        return NextResponse.json({ error: first?.code === "custom" || first?.code === "too_small" ? first.message : `${where}${first?.message}`, issues: e.issues }, { status: 400 });
      }
      if (e instanceof UnauthorizedError) return NextResponse.json({ error: e.message }, { status: 401 });
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const raw = await req.json().catch(() => {
    throw new HttpError(400, "Invalid JSON body");
  });
  return schema.parse(raw);
}

export const shelfSchema = z.enum(["want", "reading", "finished"]);
