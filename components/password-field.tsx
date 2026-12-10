"use client";
import { useState } from "react";

/** Password input with a Show / Hide button. */
export function PasswordField({ id, label, autoComplete, minLength, aside }: { id: string; label: string; autoComplete: string; minLength?: number; aside?: React.ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <div className="auth-labelrow"><label htmlFor={id}>{label}</label>{aside}</div>
      <div className="pw-wrap">
        <input id={id} name="password" type={show ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} required />
        <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-controls={id}>{show ? "Hide" : "Show"}</button>
      </div>
    </div>
  );
}
