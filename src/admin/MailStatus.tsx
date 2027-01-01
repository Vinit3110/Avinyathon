import { useState, useEffect } from "react";

type Status = {
  configured: boolean;
  messages: { kind: string; state: string; attempts: number; updated: string }[];
};
export function MailStatus({ token, id }: { token: string; id: string }) {
  const [result, set] = useState<Status>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [version, refresh] = useState(0);
  const url = "/api/admin/mail?id=" + encodeURIComponent(id);
  useEffect(() => {
    const c = new AbortController();
    wait(true);
    fail("");
    fetch(url, {
      headers: { Authorization: "Bearer " + token },
      signal: c.signal,
      cache: "no-store",
      redirect: "error",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!c.signal.aborted) set(data);
      })
      .catch(() => {
        if (!c.signal.aborted) fail("Cannot check email status.");
      })
      .finally(() => {
        if (!c.signal.aborted) wait(false);
      });
    return () => c.abort();
  }, [token, url, version]);
  const retry = async () => {
    wait(true);
    fail("");
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: "{}",
        redirect: "error",
      });
      if (!r.ok) throw Error();
      set(await r.json());
    } catch {
      fail("Refresh to confirm email status.");
    } finally {
      wait(false);
    }
  };
  return (
    <section aria-live="polite">
      <h4>Registration emails · Staging</h4>
      <p>Both messages go to the test inbox only.</p>
      {error && <p role="alert">{error}</p>}
      {result && !result.configured && <p>Gmail setup incomplete. Messages remain queued.</p>}
      {result && !result.messages.length && <p>No emails scheduled for this earlier registration.</p>}
      {result?.messages.map((m) => (
        <p key={m.kind}>
          {m.kind === "admin" ? "Admin alert" : "Industry receipt"} · {m.state} · {m.attempts}/5 attempts
        </p>
      ))}
      <button type="button" className="brief" disabled={busy} onClick={() => refresh((v) => v + 1)}>
        Refresh email status
      </button>
      {result?.configured &&
        result.messages.some(
          (m) =>
            m.attempts < 5 &&
            (m.state === "failed" ||
              m.state === "queued" ||
              (m.state === "sending" && Date.now() - Date.parse(m.updated.replace(" ", "T") + "Z") > 120000)),
        ) && (
          <button type="button" className="primary" disabled={busy} onClick={retry}>
            Send outstanding messages
          </button>
        )}
    </section>
  );
}
