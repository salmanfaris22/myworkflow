import { http } from "@/shared/lib/http/client";
import type { User } from "@/entities/user";

export interface LoginResponse {
  token: string;
  user: User;
}

export async function loginApi(email: string, password: string) {
  const { data } = await http.post<LoginResponse>("/login", { email, password });
  return data;
}

export async function logoutApi() {
  await http.post("/logout");
}
