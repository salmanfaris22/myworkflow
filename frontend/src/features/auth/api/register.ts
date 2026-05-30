import axios from "axios";
import { apiBaseURL } from "@/shared/config/env";
import type { User } from "@/entities/user";

export async function registerApi(
  token: string,
  email: string,
  name: string,
  password: string
): Promise<User> {
  const { data } = await axios.post<User>(`${apiBaseURL()}/register`, {
    token,
    email,
    name,
    password,
  });
  return data;
}
