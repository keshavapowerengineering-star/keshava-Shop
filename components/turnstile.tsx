"use client";
import { useEffect, useRef } from "react";

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id: string) => void } } }

/** Cloudflare Turnstile "I am human" check inside a form. It adds a hidden field cf-turnstile-response, which the
 *  server checks. Renders nothing until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. Call window.turnstile.reset() after a
 *  failed submit (a token works once). */
export function Turnstile() {
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!key || !el.current) return;
    let id: string | undefined, gone = false;
    const draw = () => { if (!gone && el.current && window.turnstile && !id) id = window.turnstile.render(el.current, { sitekey: key, theme: "light", size: "flexible" }); };
    if (window.turnstile) draw();
    else {
      let s = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
      if (!s) {
        s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.dataset.turnstile = "1";
        document.head.appendChild(s);
      }
      s.addEventListener("load", draw);
    }
    return () => { gone = true; if (id && window.turnstile) window.turnstile.remove(id); };
  }, [key]);
  if (!key) return null;
  return <div className="ts" ref={el} />;
}
