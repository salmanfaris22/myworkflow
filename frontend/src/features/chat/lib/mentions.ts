import type { User } from "@/entities/user";

const EMAIL_MENTION_RE = /@([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/g;

export function mentionToken(email: string) {
  return `@${email}`;
}

export function filterMentionUsers(users: User[], query: string, excludeEmail?: string) {
  const q = query.toLowerCase().trim();
  return users
    .filter((u) => u.email !== excludeEmail)
    .filter((u) => {
      if (!q) return true;
      const name = (u.name || "").toLowerCase();
      const email = u.email.toLowerCase();
      const local = email.split("@")[0];
      return email.includes(q) || name.includes(q) || local.includes(q);
    })
    .slice(0, 8);
}

export type MentionMatch = { start: number; end: number; query: string };

/** Active @mention being typed at cursor (query may be empty right after @). */
export function activeMention(text: string, cursor: number): MentionMatch | null {
  const before = text.slice(0, cursor);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  const chunk = before.slice(at + 1);
  if (/\s/.test(chunk)) return null;
  if (chunk.includes("@")) return null;
  return { start: at, end: cursor, query: chunk };
}

export function insertMention(text: string, match: MentionMatch, email: string) {
  const token = mentionToken(email);
  return `${text.slice(0, match.start)}${token} ${text.slice(match.end)}`;
}

export type MentionSegment = { kind: "text" | "mention"; value: string };

export function splitMentionSegments(body: string): MentionSegment[] {
  const segments: MentionSegment[] = [];
  let last = 0;
  for (const m of body.matchAll(EMAIL_MENTION_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) segments.push({ kind: "text", value: body.slice(last, idx) });
    segments.push({ kind: "mention", value: m[1] });
    last = idx + m[0].length;
  }
  if (last < body.length) segments.push({ kind: "text", value: body.slice(last) });
  return segments.length ? segments : [{ kind: "text", value: body }];
}
