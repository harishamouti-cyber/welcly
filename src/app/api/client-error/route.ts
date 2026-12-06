import { z } from "zod";
import { body, failure, limited, sameOrigin } from "@/lib/security";
import { reportError } from "@/lib/error-report";

/** A visitor's browser hit an error on a Welcly page: report it (see error-report.ts). */
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await limited(req, "client-error", 10, 600);
    const data = await body(
      req,
      z.object({
        message: z.string().trim().min(1).max(2000),
        name: z.string().trim().max(120).optional(),
        stack: z.string().max(6000).optional(),
        path: z.string().trim().max(500).optional(),
        digest: z.string().trim().max(120).optional(),
      }),
      12288,
    );
    await reportError({ source: "browser", ...data });
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
}
