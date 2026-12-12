import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  fetchProfile,
  loginUser,
  logoutUser,
  refreshSession,
  updateProfile,
  type LoginInput,
  type TokenResponse,
  type UserProfile,
  type UserProfileUpdateInput,
} from "../services/api";

interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
  rememberMe: boolean;
}

interface AuthContextValue {
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  login: (input: LoginInput) => Promise<TokenResponse>;
  logout: () => Promise<void>;
  refreshUserSession: () => Promise<boolean>;
  saveProfile: (input: UserProfileUpdateInput) => Promise<UserProfile>;
}

const STORAGE_KEY = "landtrace_auth_session_v1";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredSession(): StoredSession | null {
  try {
    const rawLocal = window.localStorage.getItem(STORAGE_KEY);
    if (rawLocal) {
      return JSON.parse(rawLocal) as StoredSession;
    }
    const rawSession = window.sessionStorage.getItem(STORAGE_KEY);
    if (rawSession) {
      return JSON.parse(rawSession) as StoredSession;
    }
  } catch {
    return null;
  }
  return null;
}

function writeStoredSession(session: StoredSession | null): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    if (!session) {
      return;
    }
    const serialized = JSON.stringify(session);
    if (session.rememberMe) {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, serialized);
    }
  } catch {
    // Storage may be restricted in private browsing contexts
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState<boolean>(false);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);

  const applyTokenResponse = useCallback((res: TokenResponse, remember: boolean) => {
    setUser(res.user);
    setAccessToken(res.access_token);
    setRefreshToken(res.refresh_token);
    setRememberMe(remember);
    writeStoredSession({
      accessToken: res.access_token,
      refreshToken: res.refresh_token,
      user: res.user,
      rememberMe: remember,
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      const stored = readStoredSession();
      if (!stored) {
        if (!cancelled) setIsBootstrapping(false);
        return;
      }
      try {
        const profile = await fetchProfile(stored.accessToken);
        if (!cancelled) {
          setUser(profile);
          setAccessToken(stored.accessToken);
          setRefreshToken(stored.refreshToken);
          setRememberMe(stored.rememberMe);
        }
      } catch {
        try {
          const refreshed = await refreshSession(stored.refreshToken);
          if (!cancelled) {
            applyTokenResponse(refreshed, stored.rememberMe);
          }
        } catch {
          writeStoredSession(null);
        }
      } finally {
        if (!cancelled) setIsBootstrapping(false);
      }
    };
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [applyTokenResponse]);

  const login = useCallback(
    async (input: LoginInput) => {
      const res = await loginUser(input);
      applyTokenResponse(res, input.remember_me);
      return res;
    },
    [applyTokenResponse]
  );

  const logout = useCallback(async () => {
    if (refreshToken) {
      await logoutUser(refreshToken);
    }
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
    setRememberMe(false);
    writeStoredSession(null);
  }, [refreshToken]);

  const refreshUserSession = useCallback(async () => {
    if (!refreshToken) return false;
    try {
      const refreshed = await refreshSession(refreshToken);
      applyTokenResponse(refreshed, rememberMe);
      return true;
    } catch {
      await logout();
      return false;
    }
  }, [applyTokenResponse, logout, refreshToken, rememberMe]);

  const saveProfile = useCallback(
    async (input: UserProfileUpdateInput) => {
      if (!accessToken) {
        throw new Error("You must be signed in to update your profile.");
      }
      const updated = await updateProfile(accessToken, input);
      setUser(updated);
      if (refreshToken) {
        writeStoredSession({
          accessToken,
          refreshToken,
          user: updated,
          rememberMe,
        });
      }
      return updated;
    },
    [accessToken, refreshToken, rememberMe]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        refreshToken,
        isAuthenticated: Boolean(user && accessToken),
        isBootstrapping,
        login,
        logout,
        refreshUserSession,
        saveProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
