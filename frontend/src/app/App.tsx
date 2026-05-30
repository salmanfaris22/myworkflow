import { BrowserRouter, Route, Routes } from "react-router-dom";
import { LoginPage } from "@/pages/login";
import { RegisterPage } from "@/pages/register";
import { useAuth } from "@/features/auth";
import { PlannerApp } from "./PlannerApp";

export function App() {
  const { authed, user, login, logout } = useAuth();

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/*"
          element={
            authed ? (
              <PlannerApp userEmail={user?.email || ""} onLogout={logout} />
            ) : (
              <LoginPage
                onLogin={async (email, password) => {
                  const res = await login(email, password);
                  return res.ok ? { ok: true } : { ok: false, error: res.error };
                }}
              />
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
