import { FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { registerApi } from "@/features/auth/api/register";
import { parseApiError } from "@/shared/errors/apiError";
import { Icon } from "@/shared/ui";

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token] = useState(() => params.get("token") || "");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!token) {
      setErr("Missing invite token — use the link from your admin.");
      return;
    }
    setBusy(true);
    try {
      await registerApi(token, email, name, password);
      setDone(true);
      setTimeout(() => navigate("/"), 2000);
    } catch (ex) {
      setErr(parseApiError(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-app p-4">
      <form
        onSubmit={submit}
        className="card p-9 w-[min(100vw-2rem,400px)]"
        style={{ animation: "pop .35s cubic-bezier(.2,.8,.2,1)" }}
      >
        <h1 className="text-[22px] font-bold flex items-center gap-2.5 m-0 txt">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
            style={{ background: "linear-gradient(135deg,#3b6ef6,#7c4dff)" }}
          >
            <Icon name="FiUserPlus" size={19} />
          </span>
          Join myFlow
        </h1>
        <p className="muted text-[13px] mt-1.5 mb-6">Create your account with an invite link</p>

        {done ? (
          <div className="text-[#30a46c] text-sm py-4">
            Account created! Redirecting to sign in…
          </div>
        ) : (
          <>
            <label className="block text-xs muted font-semibold mb-1.5">Email</label>
            <input
              className="inp"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <label className="block text-xs muted font-semibold mt-4 mb-1.5">Name</label>
            <input className="inp" value={name} onChange={(e) => setName(e.target.value)} />
            <label className="block text-xs muted font-semibold mt-4 mb-1.5">Password</label>
            <input
              className="inp"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="submit"
              disabled={busy || !token}
              className="btn btn-primary w-full justify-center mt-6 py-2.5"
            >
              {busy ? "Creating…" : "Create account"}
            </button>
          </>
        )}

        {err && <div className="text-[#e5484d] text-[13px] mt-3">{err}</div>}
        {!token && !done && (
          <div className="text-[#e5484d] text-[13px] mt-3">
            No invite token in URL. Ask an admin for an invite link.
          </div>
        )}

        <div className="mt-5 text-xs muted text-center">
          Already have an account?{" "}
          <Link to="/" className="font-semibold" style={{ color: "var(--accent)" }}>
            Sign in
          </Link>
        </div>
      </form>
    </div>
  );
}
