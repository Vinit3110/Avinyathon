import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

const staging = import.meta.env.MODE === "staging";
if (staging || import.meta.env.MODE === "sandbox") {
  const banner = document.createElement("div");
  banner.textContent = (staging ? "STAGING" : "LOCAL TEST") + "  /  Fictional data only  /  Do not pay";
  banner.style.cssText =
    "position:sticky;top:0;z-index:1000;background:#fde68a;color:#451a03;text-align:center;font:600 12px/20px system-ui;padding:6px";
  document.body.prepend(banner);
  const style = document.createElement("style");
  style.textContent = ".desk > aside {top:32px;height:calc(100dvh - 32px)} nav.sticky {top:32px}";
  document.head.append(style);
}

createRoot(document.getElementById("root")!).render(<App />);
