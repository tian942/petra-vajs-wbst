import type { IncomingMessage, ServerResponse } from "node:http";
import { contactFields, sendContactEmail } from "../server/contact.js";

export default async function handler(
  request: IncomingMessage & { body?: unknown },
  response: ServerResponse
) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  const reply = (status: number) => {
    response.statusCode = status;
    response.end(JSON.stringify({ success: status === 200 }));
  };
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return reply(405);
  }
  const origins = new Set([
    "https://petravajs.com",
    "https://www.petravajs.com",
    ...[
      process.env.VERCEL_URL,
      process.env.VERCEL_BRANCH_URL,
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
    ]
      .filter(Boolean)
      .map(host => `https://${host}`),
    ...(process.env.NODE_ENV !== "production"
      ? ["http://localhost:3000", "http://127.0.0.1:3000"]
      : []),
  ]);
  if (
    typeof request.headers.origin !== "string" ||
    !origins.has(request.headers.origin)
  )
    return reply(403);
  if (
    !request.headers["content-type"]
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return reply(415);
  if (Number(request.headers["content-length"] || 0) > 20000) return reply(413);
  const input = contactFields.safeParse(request.body);
  if (!input.success || input.data.website) return reply(400);
  try {
    await sendContactEmail(input.data);
    return reply(200);
  } catch (error) {
    // Never log a visitor's message or credentials.
    console.error(
      "[Contact] Email failed",
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "EMAIL_UNAVAILABLE"
    );
    return reply(503);
  }
}
