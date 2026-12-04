import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import type { Auth } from 'firebase-admin/auth';

let cachedAuth: Auth | null = null;

export async function getAdminAuth(): Promise<Auth> {
  if (cachedAuth) return cachedAuth;
  const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
    import('firebase-admin/app'),
    import('firebase-admin/auth'),
  ]);
  if (!getApps().length) {
    initializeApp({
      projectId: firebaseConfig.projectId,
    });
  }
  cachedAuth = getAuth();
  return cachedAuth;
}
