import { useRef, useState, type FormEvent, type RefObject } from "react";
import { toast } from "sonner";

export function BookingDialog({
  dialogRef,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const attempt = useRef<{ payload: string; id: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const data = {
      ...Object.fromEntries(fields.entries()),
      soglasje: fields.get("soglasje") === "on",
    };
    const payload = JSON.stringify(data);
    if (attempt.current?.payload !== payload)
      attempt.current = { payload, id: crypto.randomUUID() };
    setStatus("sending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, requestId: attempt.current.id }),
        signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true)
        throw new Error("SEND_FAILED");
      form.reset();
      attempt.current = null;
      setStatus("idle");
      dialogRef.current?.close();
      toast.success("Hvala, vaše sporočilo je poslano.");
    } catch {
      setStatus("error");
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="booking-dialog"
      aria-labelledby="booking-title"
    >
      <div className="booking-heading">
        <h2 id="booking-title" className="section-title">
          Dogovor za uvodni pogovor
        </h2>
        <button
          type="button"
          aria-label="Zapri obrazec"
          onClick={() => dialogRef.current?.close()}
        >
          ×
        </button>
      </div>
      <p>Izpolnite obrazec in odgovorila vam bom v najkrajšem možnem času.</p>
      <form onSubmit={submit} aria-busy={status === "sending"}>
        <fieldset disabled={status === "sending"}>
          <label>
            Ime in priimek
            <input name="ime" autoComplete="name" required maxLength={120} />
          </label>
          <label>
            E-pošta
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            Telefon
            <input
              name="telefon"
              type="tel"
              autoComplete="tel"
              required
              maxLength={40}
            />
          </label>
          <label>
            Razlog
            <textarea name="sporocilo" rows={3} required maxLength={2000} />
          </label>
          <label className="booking-consent">
            <input name="soglasje" type="checkbox" required />
            <span>
              Strinjam se, da se moji podatki uporabijo izključno za odgovor na
              moje sporočilo.
            </span>
          </label>
          <div className="booking-trap" aria-hidden="true">
            <label>
              Spletna stran
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <button type="submit" className="btn-sage">
            {status === "sending" ? "Pošiljam …" : "Pošlji"}
          </button>
        </fieldset>
        {status === "error" && (
          <p role="alert">
            Sporočila ni bilo mogoče poslati. Vaši vnosi so ohranjeni. Poskusite
            znova ali pišite na{" "}
            <a href="mailto:petravajs@gmail.com">petravajs@gmail.com</a>.
          </p>
        )}
      </form>
    </dialog>
  );
}
