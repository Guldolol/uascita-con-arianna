import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { isOwnerEmail, OWNER_EMAIL } from '../utils/calendarLogic';
import { auth } from './firebase';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'consent select_account',
  login_hint: OWNER_EMAIL,
});

let isSigningIn = false;
// Strictly in-memory OAuth access token cache (never localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

function mapFirebaseAuthError(error: unknown): Error {
  const code = (error as { code?: string })?.code;
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return new Error(
      `Questo dominio (${host}) non è ancora autorizzato per l'accesso Google su Firebase. Apri l'app dall'URL ufficiale di anteprima/condivisione oppure aggiungi "${host}" nei domini autorizzati in Firebase Authentication.`
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error('Finestra di accesso Google chiusa prima del completamento.');
  }
  if (code === 'auth/popup-blocked') {
    return new Error(
      'Il browser ha bloccato il popup di Google. Consenti i popup per questo sito e riprova.'
    );
  }
  if (error instanceof Error) {
    return error;
  }
  return new Error('Accesso con Google non riuscito.');
}

export const initAuth = (
  onOwnerSession?: (user: User, token: string | null) => void,
  onSignedOut?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user && isOwnerEmail(user.email)) {
      onOwnerSession?.(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      if (user && !isSigningIn) {
        await auth.signOut().catch(() => {});
      }
      onSignedOut?.();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    if (!isOwnerEmail(result.user.email)) {
      cachedAccessToken = null;
      await auth.signOut().catch(() => {});
      throw new Error(
        `Solo l’account di Guido (${OWNER_EMAIL}) può collegare il Google Calendar.`
      );
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Impossibile ottenere il token di accesso Google Calendar.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    throw mapFirebaseAuthError(err);
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearAccessToken = (): void => {
  cachedAccessToken = null;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};
