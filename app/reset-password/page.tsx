"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import "../auth.css";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) {
      setMsg("Supabase is not configured.");
      return;
    }
    if (password.length < 6) {
      setMsg("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setMsg("Passwords do not match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMsg(error.message);
    } else {
      setMsg("Password updated successfully. Redirecting to Login...");
      setTimeout(() => router.push("/login"), 1500);
    }
  }

  return (
    <main className="authWrap">
      <div>
        <form className="authCard" onSubmit={submit}>
          <h1>Choose a new password</h1>
          <input type="password" required minLength={6} placeholder="New password" value={password} onChange={e => setPassword(e.target.value)} />
          <input type="password" required minLength={6} placeholder="Confirm new password" value={confirm} onChange={e => setConfirm(e.target.value)} />
          <button className="primary" disabled={busy}>
            {busy ? "Updating..." : "Update password"}
          </button>
          {msg && <p className="authError">{msg}</p>}
        </form>
        <div className="authBottom"><Link href="/login">Back to Login</Link></div>
      </div>
    </main>
  );
}
