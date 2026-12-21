import { applicationDefault, cert, getApps, initializeApp, type Credential } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) throw new Error("Firebase project ID is missing.");

/**
 * Where the server gets its Firebase credentials:
 * - FIREBASE_SERVICE_ACCOUNT_JSON: the whole service-account file pasted as one environment variable. Use this on hosts
 *   where the file cannot be placed on disk, such as Render.
 * - Otherwise the file named by GOOGLE_APPLICATION_CREDENTIALS, which suits a local computer.
 */
function loadCredential(): Credential {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return applicationDefault();
  try {
    return cert(JSON.parse(raw));
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole service-account file as it was downloaded.");
  }
}

const app = getApps().find((item) => item.name === "txmate-admin") ?? initializeApp({
  credential: loadCredential(),
  projectId,
}, "txmate-admin");

export const firebaseAdminMessaging = getMessaging(app);
