import { useEffect, useState } from "react";
import type { WorkspaceState } from "@/entities/workspace";
import { BUILTIN_TYPES } from "@/shared/constants";
import { Icon, TypeChip } from "@/shared/ui";
import { esc } from "@/shared/lib/format";
import { http } from "@/shared/lib/http/client";
import { parseApiError } from "@/shared/errors/apiError";
import { createInvite, fetchInvites, type Invite } from "@/features/invite/api/invites";

type Props = {
  state: WorkspaceState;
  user: string;
  theme: string;
  setTheme: (theme: string) => void;
  reload: () => Promise<void>;
};

const iconChoices = [
  "FiTag",
  "FiFlag",
  "FiStar",
  "FiBox",
  "FiZap",
  "FiBookmark",
  "FiTarget",
  "FiActivity",
  "FiDatabase",
  "FiCode",
];

export function SettingsPage({ state, theme, setTheme, reload }: Props) {
  const [tName, setTName] = useState("");
  const [tColor, setTColor] = useState("#3b6ef6");
  const [tIcon, setTIcon] = useState("FiTag");
  const [tErr, setTErr] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uName, setUName] = useState("");
  const [uPass, setUPass] = useState("");
  const [uRole, setURole] = useState("member");
  const [uErr, setUErr] = useState("");
  const [invites, setInvites] = useState<Invite[]>([]);
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState("member");
  const [invErr, setInvErr] = useState("");
  const [invMsg, setInvMsg] = useState("");
  const [lastLink, setLastLink] = useState("");
  const [copiedToken, setCopiedToken] = useState("");

  useEffect(() => {
    fetchInvites()
      .then(setInvites)
      .catch(() => {});
  }, []);

  const inviteLink = (token: string) => `${window.location.origin}/register?token=${token}`;

  const copyLink = async (token: string) => {
    const link = inviteLink(token);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedToken(token);
      setInvMsg("Invite link copied");
      setTimeout(() => {
        setInvMsg("");
        setCopiedToken("");
      }, 2500);
    } catch {
      setInvMsg(link);
    }
  };

  const addInvite = async () => {
    setInvErr("");
    setInvMsg("");
    try {
      const inv = await createInvite(invEmail.trim(), invRole);
      setInvites((prev) => [inv, ...prev]);
      setInvEmail("");
      const link = inviteLink(inv.token);
      setLastLink(link);
      await copyLink(inv.token);
    } catch (e) {
      setInvErr(parseApiError(e));
    }
  };

  const addType = async () => {
    setTErr("");
    if (!tName.trim()) return;
    try {
      await http.post("/types", {
        name: tName.trim().toLowerCase().replace(/\s+/g, "_"),
        color: tColor,
        icon: tIcon,
      });
      setTName("");
      await reload();
    } catch (e) {
      setTErr(parseApiError(e));
    }
  };

  const addUser = async () => {
    setUErr("");
    if (!uEmail || !uPass) return;
    try {
      await http.post("/users", { email: uEmail, name: uName, password: uPass, role: uRole });
      setUEmail("");
      setUName("");
      setUPass("");
      await reload();
    } catch (e) {
      setUErr(parseApiError(e));
    }
  };

  return (
    <div
      className="anim-fade grid gap-4"
      style={{ gridTemplateColumns: "repeat(auto-fit,minmax(330px,1fr))" }}
    >
      <div className="card p-[18px]">
        <h3 className="font-semibold mb-3 flex items-center gap-2 txt">
          <Icon name="FiDroplet" size={15} /> Appearance
        </h3>
        <div className="flex gap-2">
          {(["light", "dark"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setTheme(m)}
              className={"btn flex-1 justify-center capitalize " + (theme === m ? "btn-primary" : "")}
            >
              <Icon name={m === "light" ? "FiSun" : "FiMoon"} size={15} />
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="card p-[18px]">
        <h3 className="font-semibold mb-3 flex items-center gap-2 txt">
          <Icon name="FiTag" size={15} /> Custom item types
        </h3>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {Object.keys(BUILTIN_TYPES).map((t) => (
            <TypeChip key={t} t={t} />
          ))}
          {(state.types || []).map((t) => (
            <TypeChip key={t.name} t={t.name} />
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <input
            className="inp"
            placeholder="Type name (e.g. epic, spike)"
            value={tName}
            onChange={(e) => setTName(e.target.value)}
          />
          <div className="flex gap-2 items-center">
            <input
              type="color"
              value={tColor}
              onChange={(e) => setTColor(e.target.value)}
              className="w-10 h-9 rounded border bd2 bg-transparent"
            />
            <select className="inp" value={tIcon} onChange={(e) => setTIcon(e.target.value)}>
              {iconChoices.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-primary whitespace-nowrap" onClick={addType}>
              <Icon name="FiPlus" size={14} /> Add
            </button>
          </div>
          {tErr && <div className="text-[#e5484d] text-xs">{tErr}</div>}
        </div>
      </div>
      <div className="card p-[18px]">
        <h3 className="font-semibold mb-3 flex items-center gap-2 txt">
          <Icon name="FiUsers" size={15} /> Team members
        </h3>
        <div className="mb-3">
          {(state.users || []).map((u) => (
            <div
              key={u.email}
              className="flex items-center gap-2 py-1.5 border-b bd last:border-0"
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold"
                style={{ background: "var(--accent)" }}
              >
                {(u.name || u.email)[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold txt truncate">
                  {esc(u.name || u.email)}
                </div>
                <div className="muted text-xs truncate">{u.email}</div>
              </div>
              <span
                className="ml-auto text-[10px] uppercase font-bold px-2 py-0.5 rounded"
                style={{ background: "var(--hover)" }}
              >
                {u.role}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <input
            className="inp"
            placeholder="email"
            value={uEmail}
            onChange={(e) => setUEmail(e.target.value)}
          />
          <div className="flex gap-2">
            <input
              className="inp"
              placeholder="name"
              value={uName}
              onChange={(e) => setUName(e.target.value)}
            />
            <select
              className="inp !w-28"
              value={uRole}
              onChange={(e) => setURole(e.target.value)}
            >
              <option value="member">member</option>
              <option value="admin">admin</option>
            </select>
          </div>
          <div className="flex gap-2">
            <input
              className="inp"
              type="password"
              placeholder="password"
              value={uPass}
              onChange={(e) => setUPass(e.target.value)}
            />
            <button type="button" className="btn btn-primary whitespace-nowrap" onClick={addUser}>
              <Icon name="FiPlus" size={14} /> Add
            </button>
          </div>
          {uErr && <div className="text-[#e5484d] text-xs">{uErr}</div>}
        </div>
      </div>
      <div className="card p-[18px]">
        <h3 className="font-semibold mb-3 flex items-center gap-2 txt">
          <Icon name="FiMail" size={15} /> Invite teammates
        </h3>
        <p className="text-xs muted mb-3">
          Generate a link — new users register at{" "}
          <code className="text-[11px]">/register?token=…</code>
        </p>
        <div className="flex flex-col gap-2 mb-3">
          <input
            className="inp"
            placeholder="Email (optional — locks invite to this address)"
            value={invEmail}
            onChange={(e) => setInvEmail(e.target.value)}
          />
          <div className="flex gap-2">
            <select className="inp" value={invRole} onChange={(e) => setInvRole(e.target.value)}>
              <option value="member">member</option>
              <option value="admin">admin</option>
            </select>
            <button type="button" className="btn btn-primary whitespace-nowrap" onClick={addInvite}>
              <Icon name="FiLink" size={14} /> Create invite
            </button>
          </div>
          {invErr && <div className="text-[#e5484d] text-xs">{invErr}</div>}
          {invMsg && <div className="text-[#30a46c] text-xs">{invMsg}</div>}
          {lastLink && (
            <div className="text-[11px] muted break-all surface2 p-2 rounded border bd">{lastLink}</div>
          )}
        </div>
        <div className="space-y-2 max-h-[200px] overflow-y-auto">
          {invites.length ? (
            invites.map((inv) => (
              <div
                key={inv.token}
                className="flex items-center gap-2 py-2 border-b bd last:border-0 text-[12px]"
              >
                <div className="flex-1 min-w-0">
                  <div className="txt font-semibold truncate">{inv.email || "Any email"}</div>
                  <div className="muted text-[11px]">
                    {inv.role} · {inv.usedAt ? `used by ${inv.usedBy}` : "pending"}
                  </div>
                </div>
                {!inv.usedAt && (
                  <button
                    type="button"
                    className={`btn !py-1 !px-2 text-[11px] ${copiedToken === inv.token ? "!border-[#30a46c] !text-[#30a46c]" : ""}`}
                    onClick={() => copyLink(inv.token)}
                  >
                    <Icon name={copiedToken === inv.token ? "FiCheck" : "FiCopy"} size={12} />
                    {copiedToken === inv.token ? "Copied" : "Copy link"}
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="muted text-sm">No invites yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
