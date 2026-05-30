import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/shared/ui/Icon";

type Props = {
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
};

export function LoginPage({ onLogin }: Props) {
  const [email, setEmail] = useState("admin@gmail.com");
  const [password, setPassword] = useState("admin@123");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const res = await onLogin(email, password);
    if (!res.ok) setErr(res.error ?? "Login failed");
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-app p-4">
      <form
        onSubmit={submit}
        className="card p-9 w-[360px]"
        style={{ animation: "pop .35s cubic-bezier(.2,.8,.2,1)" }}
      >
        <h1 className="text-[22px] font-bold flex items-center gap-2.5 m-0 txt">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
            style={{ background: "linear-gradient(135deg,#3b6ef6,#7c4dff)" }}
          >
            <Icon name="FiLayers" size={19} />
          </span>{" "}
          myFlow
        </h1>
        <p className="muted text-[13px] mt-1.5 mb-6">Sign in to your workspace</p>
        <label className="block text-xs muted font-semibold mb-1.5">Email</label>
        <input
          className="inp"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
        />
        <label className="block text-xs muted font-semibold mt-4 mb-1.5">Password</label>
        <input
          className="inp"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
        />
        <button
          type="submit"
          disabled={busy}
          className="btn btn-primary w-full justify-center mt-6 py-2.5"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
        {err && <div className="text-[#e5484d] text-[13px] mt-3">{err}</div>}
        <div className="mt-4 text-xs muted text-center">
          Have an invite?{" "}
          <Link to="/register" className="font-semibold" style={{ color: "var(--accent)" }}>
            Create account
          </Link>
        </div>
        <div className="mt-3 text-xs muted text-center surface2 py-2 rounded-lg border bd">
          Default admin · admin@gmail.com / admin@123
        </div>
      </form>
    </div>
  );
}
