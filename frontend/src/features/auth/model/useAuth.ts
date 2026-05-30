import { useCallback, useState } from "react";
import type { User } from "@/entities/user";
import { STORAGE_KEYS } from "@/shared/constants/storageKeys";
import { parseApiError } from "@/shared/errors/apiError";
import { loginApi, logoutApi } from "../api/login";

export function useAuth() {
  const [authed, setAuthed] = useState(() => !!localStorage.getItem(STORAGE_KEYS.token));
  const [user, setUser] = useState<User | null>(() => {
    const email = localStorage.getItem(STORAGE_KEYS.user);
    return email ? { email, name: "", role: "member", createdDate: "" } : null;
  });

  const login = useCallback(async (email: string, password: string) => {
    try {
      const data = await loginApi(email, password);
      localStorage.setItem(STORAGE_KEYS.token, data.token);
      localStorage.setItem(STORAGE_KEYS.user, data.user.email);
      setUser(data.user);
      setAuthed(true);
      return { ok: true as const };
    } catch (e) {
      return { ok: false as const, error: parseApiError(e) };
    }
  }, []);

  const logout = useCallback(() => {
    logoutApi().catch(() => {});
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.user);
    setAuthed(false);
    setUser(null);
  }, []);

  return { authed, user, login, logout };
}
