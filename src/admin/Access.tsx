import { useEffect, useRef, useState } from "react";
import logo from "@/assets/avinyathon-2027.svg";
import type { Registration, Entry, Decision, AccessRights } from "./model";
import type { LoadDocument } from "./PrivateDocument";
import Admin from "./Admin";

type Identity = {
  initialize(options: {
    client_id: string;
    callback: (result: { credential: string }) => void;
    auto_select: boolean;
  }): void;
  renderButton(element: HTMLElement, options: Record<string, string>): void;
  disableAutoSelect(): void;
};
declare global {
  interface Window {
    google?: { accounts: { id: Identity } };
  }
}

type Page = {
  facultyPortal?: boolean;
  activity?: Entry[];
  access?: AccessRights;
  email: string;
  expires: number;
  registrations: Registration[];
  next: string | null;
};
export type Session = Omit<Page, "next"> & {
  token: string;
  logout: () => void;
  loadDocument: LoadDocument;
  refresh: () => void;
  previewAs: (role: string) => void;
  save: (id: string, subject: string, revision: number, decision: Decision) => Promise<Entry>;
};

export function Login({ signIn }: { signIn: (value: string) => void }) {
  const button = useRef<HTMLDivElement>(null);
  const [error, fail] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    let script: HTMLScriptElement;
    async function start() {
      const res = await fetch("/api/admin/config", { cache: "no-store" });
      if (!res.ok) throw Error();
      const { clientId } = await res.json();
      if (!active) return;
      if (!clientId) throw Error();
      function show() {
        if (!active) return;
        const google = window.google?.accounts.id;
        if (!google || !button.current) {
          fail("Google sign-in is unavailable.");
          return;
        }
        google.initialize({
          client_id: clientId,
          auto_select: false,
          callback: ({ credential }) => {
            if (active) signIn(credential);
          },
        });
        google.renderButton(button.current, { theme: "outline", size: "large", text: "signin_with" });
        setLoading(false);
      }
      if (window.google?.accounts.id) show();
      else {
        script = document.createElement("script");
        if (location.hostname === "localhost") script.referrerPolicy = "no-referrer-when-downgrade";
        script.src = "https://accounts.google.com/gsi/client";
        script.onload = show;
        script.onerror = () => fail("Unable to load Google sign-in. Check your connection.");
        document.head.append(script);
      }
    }
    start().catch(() => {
      if (active) fail("Sign-in is unavailable. Check the Google client ID and administrator settings.");
    });
    return () => {
      active = false;
      script?.remove();
    };
  }, [signIn]);
  return (
    <>
      {error ? <p role="alert">{error}</p> : loading && <p role="status">Loading Google sign-in…</p>}
      <div ref={button} />
      {error && <button onClick={() => location.reload()}>Retry</button>}
    </>
  );
}

const headers = (credential: string, role: string): Record<string, string> => ({
  Authorization: "Bearer " + credential,
  ...(role ? { "X-Preview-Role": role } : {}),
});

export default function Access() {
  const [token, setToken] = useState("");
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");
  const [version, refresh] = useState(0);
  function logout(message = "") {
    setToken("");
    setRole("");
    setPage(null);
    setError(message);
    window.google?.accounts.id.disableAutoSelect();
  }
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let timer: number;
    const expire = () => logout("Your session expired. Sign in again.");
    const clear = () => logout();
    window.addEventListener("pagehide", clear);
    async function load() {
      const registrations: Registration[] = [];
      const activity: Entry[] = [];
      let next = "";
      do {
        const res = await fetch("/api/admin/registrations" + next, {
          headers: headers(token, role),
          cache: "no-store",
          redirect: "error",
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (res.status === 401) return expire();
        if (res.status === 403) return logout("This account does not have administrator access.");
        if (!res.ok) throw Error();
        const part: Page = await res.json();
        if (controller.signal.aborted) return;
        if (part.expires <= Date.now()) return expire();
        activity.push(...(part.activity ?? []));
        registrations.push(...part.registrations);
        next = part.next ? "?" + part.next : "";
        if (!next) {
          timer = window.setTimeout(expire, part.expires - Date.now());
          setPage({ ...part, registrations, activity: activity.sort((a, b) => b.seq - a.seq) });
        }
      } while (next);
    }
    load().catch(() => {
      if (!controller.signal.aborted) logout("Unable to load registrations. Please try signing in again.");
    });
    return () => {
      window.removeEventListener("pagehide", clear);
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [token, version, role]);
  if (page)
    return (
      <Admin
        session={{
          ...page,
          token,
          async loadDocument(id, slot, signal) {
            const res = await fetch("/api/admin/document?" + new URLSearchParams({ id, slot }), {
              headers: headers(token, role),
              signal,
              cache: "no-store",
              redirect: "error",
            });
            if (res.status === 401 || res.status === 403) logout("Access expired. Sign in again.");
            if (!res.ok) throw Error();
            return res.blob();
          },
          previewAs(value) {
            setPage(null);
            setRole(value);
            refresh((v) => v + 1);
          },
          async save(id, subject, revision, decision) {
            const res = await fetch("/api/admin/reviews", {
              method: "POST",
              headers: { ...headers(token, role), "Content-Type": "application/json" },
              redirect: "error",
              cache: "no-store",
              body: JSON.stringify({
                id,
                subject,
                revision,
                status: decision.status,
                note: decision.note,
                confirmed: decision.kind === "payment" && decision.confirmed,
              }),
              signal: AbortSignal.timeout(15000),
            });
            if (res.status === 401) logout("Session expired. Sign in again.");
            const result = await res.json();
            if (!res.ok) throw Error(result.error || "Save failed. Refresh and try again.");
            return result;
          },
          logout: () => logout(),
          refresh: () => {
            setPage(null);
            refresh((v) => v + 1);
          },
        }}
      />
    );
  return (
    <div className="adminAccess">
      <section>
        <img src={logo} alt="Avinyathon 2027" />
        <h1>Administrator access</h1>
        {token ? (
          <p role="status">Loading registrations…</p>
        ) : (
          <>
            <p>Use your approved Google account to view industry registrations.</p>
            {error && <p role="alert">{error}</p>}
            <Login signIn={setToken} />
          </>
        )}
        <a href="/">Return to public website</a>
      </section>
    </div>
  );
}
