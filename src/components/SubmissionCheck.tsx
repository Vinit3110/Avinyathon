import { useEffect, useRef, useState } from "react";

type Widget = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Widget } }

export default function SubmissionCheck({onToken}: {onToken: (value: string | null) => void}) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let widget: string | undefined;
    let script: HTMLScriptElement | undefined;
    const fail = () => {
      if (active) { onToken(null); setFailed(true); }
    };
    async function start() {
      const response = await fetch("/api/submit", {cache:"no-store", signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error("Unavailable");
      const {siteKey} = await response.json();
      if (!active) return;
      if (siteKey === "") return onToken("");
      function render() {
        if (!active || !container.current) return;
        if (!window.turnstile) return fail();
        widget = window.turnstile.render(container.current, {
          sitekey:siteKey, action:"industry", size:"flexible",
          callback:(token:string) => { if (active) onToken(token); },
          "expired-callback":fail, "error-callback":fail
        });
      }
      if (window.turnstile) return render();
      script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.onload = render;
      script.onerror = fail;
      document.head.append(script);
    }
    start().catch(fail);
    return () => {
      active = false;
      if (widget) window.turnstile?.remove(widget);
      script?.remove();
      onToken(null);
    };
  }, [attempt, onToken]);
  return <>
    <div ref={container}/>
    {failed && <button type="button" className="underline" onClick={() => {
      setFailed(false); setAttempt(n => n + 1);
    }}>Verification unavailable. Retry verification</button>}
  </>;
}
