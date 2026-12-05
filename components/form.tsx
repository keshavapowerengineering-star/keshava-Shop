"use client";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";

export type FormState = { error?: string; ok?: string } | null;

export function Submit({ children, className = "btn solid", confirm }: { children: React.ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={pending} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>{pending ? "Please wait…" : children}</button>;
}

/** A <form> bound to a server action that returns {error} or {ok}; shows the message under the form. */
export function ActionForm({ action, children, className }: { action: (s: FormState, f: FormData) => Promise<FormState>; children: React.ReactNode; className?: string }) {
  const [state, run] = useActionState(action, null);
  useEffect(() => { if (state?.error) window.turnstile?.reset(); }, [state]);   // a bot-check token works once
  return (
    <form action={run} className={className}>
      {children}
      {state?.error && <p className="notice err" role="alert">{state.error}</p>}
      {state?.ok && <p className="notice okm" role="status">{state.ok}</p>}
    </form>
  );
}
