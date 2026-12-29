import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
const provider = vi.fn();
import { contactFields, sendContactEmail, CONTACT_RECIPIENT } from "./contact";
import handler from "../api/contact";

const input = {
  ime: "Test visitor",
  telefon: "+38640000000",
  soglasje: true as const,
  email: "visitor@example.com",
  sporocilo: "Test inquiry",
  requestId: "5c87d271-86d5-4e51-9a9d-bd6043602a42",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("RESEND_API_KEY", "test-only-key");
  vi.stubEnv("CONTACT_FROM_EMAIL", "povprasevanja@petravajs.com");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubGlobal("fetch", provider);
  provider.mockResolvedValue({
    ok: true,
    json: async () => ({ id: "email-test-id" }),
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function post(
  body: unknown = input,
  headers: Record<string, string> = {},
  method = "POST"
) {
  const response = { statusCode: 0, setHeader: vi.fn(), end: vi.fn() };
  await handler(
    {
      method,
      headers: {
        origin: "https://petravajs.com",
        "content-type": "application/json",
        ...headers,
      },
      body,
    } as IncomingMessage,
    response as unknown as ServerResponse
  );
  return {
    status: response.statusCode,
    body: JSON.parse(response.end.mock.calls[0][0]),
    headers: response.setHeader,
  };
}

describe("Inquiry delivery", () => {
  it("sends only to Petra and replies to the visitor, without rendering their text as HTML", async () => {
    await sendContactEmail({ ...input, sporocilo: "<script>test</script>" });
    expect(provider).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Idempotency-Key": input.requestId,
        }),
      })
    );
    const mail = JSON.parse(provider.mock.calls[0][1].body);
    expect(mail.to).toEqual([CONTACT_RECIPIENT]);
    expect(mail.reply_to).toBe(input.email);
    expect(mail.text).toContain("<script>test</script>");
    expect(mail.cc).toBeUndefined();
    expect(mail.bcc).toBeUndefined();
    expect(mail.html).toBeUndefined();
  });
  it("fails without credentials instead of using a test inbox", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect((await post()).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });
  it("does not claim success when Resend rejects or fails", async () => {
    provider.mockResolvedValueOnce({ ok: false, status: 403 });
    expect(await post()).toMatchObject({
      status: 503,
      body: { success: false },
    });
    provider.mockRejectedValueOnce(new Error("Authentication failed"));
    expect(await post()).toMatchObject({
      status: 503,
      body: { success: false },
    });
  });
  it("returns success only after Resend accepts the fixed recipient", async () => {
    expect(await post({ ...input, to: "other@example.com" })).toMatchObject({
      status: 200,
      body: { success: true },
    });
    expect(JSON.parse(provider.mock.calls[0][1].body).to).toEqual([
      CONTACT_RECIPIENT,
    ]);
  });
  it("validates empty, invalid and oversized inputs and rejects header injection", async () => {
    for (const body of [
      { ...input, soglasje: false },
      { ...input, telefon: "" },
      null,
      "invalid",
      { ...input, ime: "   " },
      { ...input, email: "invalid" },
      { ...input, sporocilo: "x".repeat(4001) },
      { ...input, ime: "Bad\r\nBcc: other@example.com" },
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(
      contactFields.safeParse({
        ...input,
        email: "x@example.com\r\nBcc: y@example.com",
      }).success
    ).toBe(false);
    expect(provider).not.toHaveBeenCalled();
  });
  it("blocks cross-site requests, bots and oversized bodies", async () => {
    expect(
      (await post(input, { origin: "https://unrelated.example" })).status
    ).toBe(403);
    expect((await post({ ...input, website: "bot.example" })).status).toBe(400);
    expect((await post(input, { "content-length": "20001" })).status).toBe(413);
    expect((await post(input, { "content-type": "text/plain" })).status).toBe(
      415
    );
    expect(provider).not.toHaveBeenCalled();
  });
  it("rejects GET and allows this deployment's preview origin", async () => {
    expect((await post(undefined, {}, "GET")).status).toBe(405);
    vi.stubEnv("VERCEL_URL", "petra-preview.vercel.app");
    expect(
      (await post(input, { origin: "https://petra-preview.vercel.app" })).status
    ).toBe(200);
  });
});
