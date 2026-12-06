"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import "../auth.css";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) {
      setMsg("Supabase is not configured.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    setMsg(error ? error.message : "Reset email requested. Check your inbox and spam folder.");
  }

  return (
    <main className="authWrap">
      <div>
        <form className="authCard" onSubmit={submit}>
          <h1>Reset password</h1>
          <p>Enter your account email to receive a password reset link.</p>
          <input type="email" required placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
          <button className="primary" disabled={busy}>
            {busy ? "Sending..." : "Send reset link"}
          </button>
          {msg && <p className="authError">{msg}</p>}
        </form>
        <div className="authBottom"><Link href="/login">Back to Login</Link></div>
      </div>
    </main>
  );
}
