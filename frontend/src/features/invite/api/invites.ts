import { http } from "@/shared/lib/http/client";

export type Invite = {
  token: string;
  email: string;
  role: string;
  createdBy: string;
  expiresAt: string;
  usedAt?: string;
  usedBy?: string;
};

export async function fetchInvites(): Promise<Invite[]> {
  const { data } = await http.get<Invite[]>("/invites");
  return data;
}

export async function createInvite(email: string, role: string): Promise<Invite> {
  const { data } = await http.post<Invite>("/invites", { email, role });
  return data;
}
