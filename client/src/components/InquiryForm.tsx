import { useRef, useState, type FormEvent } from "react";

export function InquiryForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const attempt = useRef<{ payload: string; id: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const payload = JSON.stringify(Object.fromEntries(fields.entries()));
    if (attempt.current?.payload !== payload)
      attempt.current = { payload, id: crypto.randomUUID() };
    setStatus("sending");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(fields.entries()),
          requestId: attempt.current.id,
        }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || result.success !== true)
        throw new Error("SEND_FAILED");
      form.reset();
      attempt.current = null;
      setStatus("sent");
    } catch {
      setStatus("error");
    } finally {
      window.clearTimeout(timeout);
    }
  }

  return (
    <div className="inquiry-card">
      <h3 className="section-title" style={{ fontSize: "1.6rem" }}>
        Pošljite povpraševanje
      </h3>
      <p style={{ marginBottom: "1.5rem", lineHeight: 1.7 }}>
        Vaše sporočilo bom prejela na petravajs@gmail.com in vam odgovorila po
        e-pošti.
      </p>
      <form
        onSubmit={submit}
        aria-label="Povpraševanje"
        aria-busy={status === "sending"}
      >
        <fieldset
          disabled={status === "sending"}
          style={{ border: 0, padding: 0, margin: 0 }}
        >
          <label htmlFor="inquiry-name">Ime in priimek</label>
          <input
            id="inquiry-name"
            name="ime"
            autoComplete="name"
            required
            maxLength={120}
          />
          <label htmlFor="inquiry-email">Vaš e-naslov</label>
          <input
            id="inquiry-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
          <label htmlFor="inquiry-message">Sporočilo</label>
          <textarea
            id="inquiry-message"
            name="sporocilo"
            rows={5}
            required
            maxLength={4000}
          />
          <div className="inquiry-trap" aria-hidden="true">
            <label htmlFor="inquiry-website">Spletna stran</label>
            <input
              id="inquiry-website"
              name="website"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>
          <button type="submit" className="btn-sage" style={{ width: "100%" }}>
            {status === "sending" ? "Pošiljam …" : "Pošlji povpraševanje"}
          </button>
        </fieldset>
        <div
          aria-live="polite"
          aria-atomic="true"
          style={{ marginTop: "1rem", lineHeight: 1.7 }}
        >
          {status === "sent" && (
            <p role="status">
              Hvala! Vaše sporočilo je bilo poslano. Odgovorila vam bom po
              e-pošti.
            </p>
          )}
          {status === "error" && (
            <p role="alert" style={{ color: "#8b2626" }}>
              Pošiljanje ni uspelo. Vaši vnosi so ohranjeni. Poskusite znova ali
              mi pišite neposredno na{" "}
              <a href="mailto:petravajs@gmail.com" className="underline">
                petravajs@gmail.com
              </a>
              .
            </p>
          )}
        </div>
      </form>
      <style>{`
        .inquiry-card { background: #EDE4D9; padding: 2rem; border-radius: 2px; min-width: 0; }
        .inquiry-card label { display: block; margin-bottom: .4rem; color: #3D5240; }
        .inquiry-card input, .inquiry-card textarea { display: block; width: 100%; padding: .8rem; margin-bottom: 1.1rem; border: 1px solid #9E8E7A; border-radius: 2px; background: #FAF8F5; color: #3A3A3A; font: inherit; }
        .inquiry-card textarea { resize: vertical; }
        .inquiry-card input:focus-visible, .inquiry-card textarea:focus-visible, .inquiry-card button:focus-visible { outline: 2px solid #3D5240; outline-offset: 3px; }
        .inquiry-card button:disabled { opacity: .65; cursor: wait; }
        .inquiry-trap { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
        @media (max-width: 540px) { .inquiry-card { padding: 1.5rem; } }
      `}</style>
    </div>
  );
}
