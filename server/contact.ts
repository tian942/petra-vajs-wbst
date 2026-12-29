import { z } from "zod";

export const CONTACT_RECIPIENT = "petravajs@gmail.com";

export const contactFields = z.object({
  ime: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[^\r\n\x00-\x1f]*$/),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .regex(/^[^\r\n]*$/),
  sporocilo: z.string().trim().min(1).max(4000),
  namen: z.string().trim().max(200).optional(),
  telefon: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^\r\n\x00-\x1f]*$/),
  soglasje: z.literal(true),
  website: z.string().max(200).optional(),
  requestId: z.string().uuid(),
});

export async function sendContactEmail(input: z.infer<typeof contactFields>) {
  const { RESEND_API_KEY, CONTACT_FROM_EMAIL } = process.env;
  if (
    !RESEND_API_KEY ||
    !CONTACT_FROM_EMAIL ||
    !z.email().safeParse(CONTACT_FROM_EMAIL).success ||
    /[\r\n]/.test(CONTACT_FROM_EMAIL)
  ) {
    throw new Error("EMAIL_NOT_CONFIGURED");
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.requestId,
    },
    body: JSON.stringify({
      from: `Petra Vajs <${CONTACT_FROM_EMAIL}>`,
      to: [CONTACT_RECIPIENT],
      reply_to: input.email,
      subject: "Novo povpraševanje — petravajs.com",
      text: `Novo povpraševanje prek petravajs.com\n\nIme: ${input.ime}\nE-naslov: ${input.email}\nTelefon: ${input.telefon}\n${input.namen ? `Namen: ${input.namen}\n` : ""}\nRazlog:\n${input.sporocilo}\n\nObiskovalec je potrdil uporabo podatkov izključno za odgovor na sporočilo.\n\nZa odgovor uporabite Odgovori (Reply).`,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`EMAIL_PROVIDER_${response.status}`);
  const result = await response.json();
  if (!result || typeof result.id !== "string" || !result.id)
    throw new Error("EMAIL_NOT_ACCEPTED");
}
