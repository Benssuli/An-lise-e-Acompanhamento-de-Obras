"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";
import { TURNSTILE_SITE_KEY } from "@/lib/env";

type TurnstileApi = {
  render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void; "expired-callback": () => void; language?: string }) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** CAPTCHA opcional (Cloudflare Turnstile). Sem NEXT_PUBLIC_TURNSTILE_SITE_KEY, não renderiza nada. */
export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const idRef = useRef<string | null>(null);

  const mount = () => {
    if (!TURNSTILE_SITE_KEY || !ref.current || !window.turnstile || idRef.current) return;
    idRef.current = window.turnstile.render(ref.current, {
      sitekey: TURNSTILE_SITE_KEY,
      callback: (t) => onToken(t),
      "expired-callback": () => onToken(null),
      language: "pt-br",
    });
  };

  useEffect(() => {
    mount();
    return () => {
      if (idRef.current && window.turnstile) window.turnstile.remove(idRef.current);
      idRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!TURNSTILE_SITE_KEY) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={mount} />
      <div ref={ref} className="my-2" />
    </>
  );
}

export const captchaEnabled = Boolean(TURNSTILE_SITE_KEY);
