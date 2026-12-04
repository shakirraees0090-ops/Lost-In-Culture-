import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { getAdminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { adminUsers, users } from '../db/schema.ts';

export type AdminRole =
  | 'super_admin'
  | 'product_manager'
  | 'order_manager'
  | 'content_manager';

export interface AdminPrincipal {
  id: number;
  email: string;
  name: string;
  role: AdminRole;
  uid?: string | null;
}

export interface AuthRequest extends Request {
  admin?: AdminPrincipal;
  firebaseUser?: {
    uid: string;
    email: string;
    name?: string;
  };
}

// Ephemeral fallback signing key when SESSION_SECRET env is unset
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signAdminToken(payload: {
  id: number;
  email: string;
  role: AdminRole;
  name: string;
}): string {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const data = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyAdminToken(token: string): {
  id: number;
  email: string;
  role: AdminRole;
  name: string;
} | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(data)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return {
      id: parsed.id,
      email: parsed.email,
      role: parsed.role,
      name: parsed.name,
    };
  } catch {
    return null;
  }
}

// Login rate limiter: max 8 attempts per 15 minutes per IP/email key
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= 8) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  return { allowed: true };
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(key: string): void {
  loginAttempts.delete(key);
}

export async function getOrCreateFirebaseUser(uid: string, email: string, name?: string) {
  const result = await db
    .insert(users)
    .values({ uid, email, name: name || null })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email, name: name || null },
    })
    .returning();
  return result[0];
}

export const requireAdmin = (allowedRoles?: AdminRole[]) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const token = authHeader.slice('Bearer '.length).trim();

    // 1. Check custom HMAC admin session token
    const session = verifyAdminToken(token);
    if (session) {
      try {
        const rows = await db
          .select()
          .from(adminUsers)
          .where(eq(adminUsers.id, session.id))
          .limit(1);
        const adminRow = rows[0];
        if (!adminRow || !adminRow.isActive) {
          return res.status(401).json({ error: 'Admin account inactive or removed' });
        }
        const role = adminRow.role as AdminRole;
        if (allowedRoles && role !== 'super_admin' && !allowedRoles.includes(role)) {
          return res.status(403).json({ error: 'Insufficient role permissions' });
        }
        req.admin = {
          id: adminRow.id,
          email: adminRow.email,
          name: adminRow.name,
          role,
          uid: adminRow.uid,
        };
        return next();
      } catch (err) {
        console.error('Admin verification DB error:', err);
        return res.status(500).json({ error: 'Authentication verification failed' });
      }
    }

    // 2. Fallback: verify Firebase ID Token (Google Sign-In)
    try {
      const adminAuth = await getAdminAuth();
      const decoded = await adminAuth.verifyIdToken(token);
      const email = (decoded.email || '').toLowerCase();
      if (!email) {
        return res.status(401).json({ error: 'Invalid Firebase account email' });
      }
      await getOrCreateFirebaseUser(decoded.uid, email, decoded.name);
      const rows = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.email, email))
        .limit(1);
      let adminRow = rows[0];

      // Auto-authorize first Google admin if no admin users exist yet
      if (!adminRow) {
        const allAdmins = await db.select({ id: adminUsers.id }).from(adminUsers).limit(1);
        if (allAdmins.length === 0) {
          const inserted = await db
            .insert(adminUsers)
            .values({
              uid: decoded.uid,
              email,
              name: decoded.name || 'Super Admin',
              role: 'super_admin',
              isActive: true,
              lastLoginAt: new Date(),
            })
            .returning();
          adminRow = inserted[0];
        }
      }

      if (!adminRow || !adminRow.isActive) {
        return res.status(403).json({
          error: 'This Google account is not authorized as an admin.',
        });
      }

      if (!adminRow.uid) {
        await db
          .update(adminUsers)
          .set({ uid: decoded.uid, lastLoginAt: new Date() })
          .where(eq(adminUsers.id, adminRow.id));
      }

      const role = adminRow.role as AdminRole;
      if (allowedRoles && role !== 'super_admin' && !allowedRoles.includes(role)) {
        return res.status(403).json({ error: 'Insufficient role permissions' });
      }

      req.admin = {
        id: adminRow.id,
        email: adminRow.email,
        name: adminRow.name,
        role,
        uid: decoded.uid,
      };
      req.firebaseUser = {
        uid: decoded.uid,
        email,
        name: decoded.name,
      };
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired authentication token' });
    }
  };
};
