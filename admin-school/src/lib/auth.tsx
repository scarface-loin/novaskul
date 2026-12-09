import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { auth } from "./firebase";

/** Rôles portés par cette app (section 2.2 de FRONTEND-INTEGRATION-GUIDE.md).
 * censeur et surveillant_general sont additifs : censeur a les mêmes droits que admin_ecole
 * (le proviseur) sauf la finance ; surveillant_general gère le contrôle des présences ;
 * secretaire (secrétaire pédagogique) saisit notes et heures d'absence et prépare les bulletins. */
export type SchoolRole = "admin_ecole" | "censeur" | "surveillant_general" | "enseignant" | "secretaire";

interface AuthState {
  user: User | null;
  role: SchoolRole | null;
  schoolId: string | null;
  /** Chargement initial de la session (avant la toute première résolution des claims). */
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Les Custom Claims (role, schoolId) sont fixées une seule fois à la création du compte et ne
 * changent jamais en cours de session (section 2.2) — pas besoin de les re-surveiller au-delà
 * du premier `getIdTokenResult` par connexion.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, role: null, schoolId: null, loading: true });

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setState({ user: null, role: null, schoolId: null, loading: false });
        return;
      }
      const { claims } = await user.getIdTokenResult();
      setState({
        user,
        role: (claims.role as SchoolRole) ?? null,
        schoolId: (claims.schoolId as string) ?? null,
        loading: false,
      });
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      signIn: async (email, password) => {
        await signInWithEmailAndPassword(auth, email, password);
      },
      signOut: () => firebaseSignOut(auth),
    }),
    [state]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé sous AuthProvider");
  return ctx;
}
