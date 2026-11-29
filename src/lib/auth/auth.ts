export type UserRole = "user" | "admin";

export interface AuthUser {
  email: string;
  name: string;
  initial: string;
  role: UserRole;
}

export const DEMO_CREDENTIALS: Record<UserRole, AuthUser & { password: string }> = {
  user: {
    email: "citizen@civitas.in",
    password: "citizen123",
    name: "User",
    initial: "U",
    role: "user",
  },
  admin: {
    email: "admin@civitas.in",
    password: "admin123",
    name: "Admin",
    initial: "A",
    role: "admin",
  },
};

const AUTH_STORAGE_KEY = "civitas_auth_user";
export const AUTH_CHANGE_EVENT = "civitas-auth-change";

export function loginWithCredentials(
  email: string,
  password: string
): AuthUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const candidates = [DEMO_CREDENTIALS.user, DEMO_CREDENTIALS.admin];

  const matched = candidates.find(
    (c) =>
      (c.email.toLowerCase() === normalizedEmail ||
        c.role === normalizedEmail) &&
      c.password === password
  );

  if (!matched) return null;

  const sessionUser: AuthUser = {
    email: matched.email,
    name: matched.name,
    initial: matched.initial,
    role: matched.role,
  };

  if (typeof window !== "undefined") {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionUser));
    document.cookie = `civitas_role=${sessionUser.role}; path=/; max-age=86400; SameSite=Lax`;
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }

  return sessionUser;
}

export function getCurrentUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed && (parsed.role === "user" || parsed.role === "admin")) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function logoutUser(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  document.cookie = "civitas_role=; path=/; max-age=0; SameSite=Lax";
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}
