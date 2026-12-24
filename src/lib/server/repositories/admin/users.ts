import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import {
  hashInviteToken,
  hashPassword,
  verifyPassword,
} from '#lib/server/auth';
import { getDb } from '#lib/server/db';
import { adminUsers, editorInvites, editorUsers } from '#lib/server/db/schema';
import { recordAudit, type AdminRuntimeEnv } from './shared';

const INVITE_TTL_MS = 1000 * 60 * 60 * 48; // 48 hours

function normalizeEmail(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Invalid email address.');
  }
  return normalized;
}

export async function listAdminUsers(runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  return db.select().from(adminUsers).where(eq(adminUsers.role, 'admin'));
}

export async function upsertAdminUser(
  githubLogin: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const normalized = githubLogin.trim().replace(/^@/, '').toLowerCase();
  if (!normalized || !/^[a-z0-9-]+$/.test(normalized)) {
    throw new Error('Invalid GitHub username.');
  }
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.githubLogin, normalized))
    .limit(1);

  await db
    .insert(adminUsers)
    .values({
      githubLogin: normalized,
      role: 'admin',
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: adminUsers.githubLogin,
      set: { role: 'admin' },
    });

  await recordAudit(db, {
    actorLogin,
    action: existing ? 'update' : 'create',
    entityType: 'admin_user',
    entityId: normalized,
    summary: `${existing ? 'Updated' : 'Added'} @${normalized} as admin`,
  });
}

export async function deleteAdminUser(
  githubLogin: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  const normalized = githubLogin.trim().replace(/^@/, '').toLowerCase();
  const normalizedActor = actorLogin.trim().replace(/^@/, '').toLowerCase();
  if (!normalized) {
    throw new Error('Invalid GitHub username.');
  }
  if (normalized === normalizedActor) {
    throw new Error('You cannot remove your own account.');
  }
  const db = await getDb(runtimeEnv);
  const [target] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.githubLogin, normalized))
    .limit(1);
  if (target?.role === 'admin') {
    const admins = await db
      .select({ githubLogin: adminUsers.githubLogin })
      .from(adminUsers)
      .where(eq(adminUsers.role, 'admin'));
    if (admins.length <= 1) {
      throw new Error('Cannot remove the last remaining admin.');
    }
  }
  await db.delete(adminUsers).where(eq(adminUsers.githubLogin, normalized));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'admin_user',
    entityId: normalized,
    summary: `Removed @${normalized}`,
  });
}

export async function listEditorUsers(runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  return db
    .select({
      id: editorUsers.id,
      email: editorUsers.email,
      invitedBy: editorUsers.invitedBy,
      createdAt: editorUsers.createdAt,
    })
    .from(editorUsers)
    .orderBy(desc(editorUsers.createdAt));
}

export async function listPendingEditorInvites(runtimeEnv?: AdminRuntimeEnv) {
  const db = await getDb(runtimeEnv);
  const nowIso = new Date().toISOString();
  const rows = await db
    .select({
      id: editorInvites.id,
      email: editorInvites.email,
      expiresAt: editorInvites.expiresAt,
      createdBy: editorInvites.createdBy,
      createdAt: editorInvites.createdAt,
    })
    .from(editorInvites)
    .where(isNull(editorInvites.usedAt))
    .orderBy(desc(editorInvites.createdAt));
  return rows.filter((row) => row.expiresAt > nowIso);
}

export async function createEditorInvite(
  rawEmail: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<{ id: string; email: string; rawToken: string; expiresAt: string }> {
  const email = normalizeEmail(rawEmail);
  const db = await getDb(runtimeEnv);

  const [existingEditor] = await db
    .select({ id: editorUsers.id })
    .from(editorUsers)
    .where(eq(editorUsers.email, email))
    .limit(1);
  if (existingEditor) {
    throw new Error(`An editor account for ${email} already exists.`);
  }

  const rawBytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  for (const b of rawBytes) binary += String.fromCharCode(b);
  const rawToken = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const tokenHash = await hashInviteToken(rawToken);

  const now = Date.now();
  const id = crypto.randomUUID();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + INVITE_TTL_MS).toISOString();

  await db.insert(editorInvites).values({
    id,
    email,
    tokenHash,
    expiresAt,
    usedAt: null,
    createdBy: actorLogin,
    createdAt,
  });

  await recordAudit(db, {
    actorLogin,
    action: 'create',
    entityType: 'editor_invite',
    entityId: id,
    summary: `Invited editor ${email}`,
  });

  return { id, email, rawToken, expiresAt };
}

export async function revokeEditorInvite(
  id: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  if (!id.trim()) throw new Error('Invalid invite ID.');
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select({ id: editorInvites.id, email: editorInvites.email })
    .from(editorInvites)
    .where(eq(editorInvites.id, id))
    .limit(1);
  if (!existing) return;

  await db.delete(editorInvites).where(eq(editorInvites.id, id));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'editor_invite',
    entityId: id,
    summary: `Revoked invite for ${existing.email}`,
  });
}

export async function deleteEditorUser(
  id: string,
  actorLogin: string,
  runtimeEnv?: AdminRuntimeEnv,
) {
  if (!id.trim()) throw new Error('Invalid editor ID.');
  const db = await getDb(runtimeEnv);
  const [existing] = await db
    .select({ id: editorUsers.id, email: editorUsers.email })
    .from(editorUsers)
    .where(eq(editorUsers.id, id))
    .limit(1);
  if (!existing) return;

  await db.delete(editorUsers).where(eq(editorUsers.id, id));
  await recordAudit(db, {
    actorLogin,
    action: 'delete',
    entityType: 'editor_user',
    entityId: id,
    summary: `Removed editor ${existing.email}`,
  });
}

export async function getValidEditorInvite(rawToken: string, runtimeEnv?: AdminRuntimeEnv) {
  if (!rawToken.trim()) return null;
  const tokenHash = await hashInviteToken(rawToken.trim());
  const db = await getDb(runtimeEnv);
  const [invite] = await db
    .select()
    .from(editorInvites)
    .where(and(eq(editorInvites.tokenHash, tokenHash), isNull(editorInvites.usedAt)))
    .limit(1);

  if (!invite || invite.expiresAt <= new Date().toISOString()) {
    return null;
  }
  return invite;
}

export async function acceptEditorInvite(
  rawToken: string,
  password: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<{ email: string }> {
  const invite = await getValidEditorInvite(rawToken, runtimeEnv);
  if (!invite) {
    throw new Error('This invite link is invalid or has expired.');
  }

  const passwordHash = await hashPassword(password);
  const db = await getDb(runtimeEnv);
  const nowIso = new Date().toISOString();

  const updated = await db
    .update(editorInvites)
    .set({ usedAt: nowIso })
    .where(and(eq(editorInvites.id, invite.id), isNull(editorInvites.usedAt)))
    .returning({ id: editorInvites.id });
  if (updated.length === 0) {
    throw new Error('This invite link has already been used.');
  }

  await db.insert(editorUsers).values({
    id: crypto.randomUUID(),
    email: invite.email,
    passwordHash,
    invitedBy: invite.createdBy,
    createdAt: nowIso,
  });

  await recordAudit(db, {
    actorLogin: invite.email,
    action: 'create',
    entityType: 'editor_user',
    entityId: invite.email,
    summary: `Accepted editor invite for ${invite.email}`,
  });

  return { email: invite.email };
}

export async function authenticateEditor(
  rawEmail: string,
  password: string,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<{ email: string } | null> {
  const trimmedEmail = rawEmail.trim().toLowerCase();
  if (!trimmedEmail || !password) return null;

  const db = await getDb(runtimeEnv);
  const [editor] = await db
    .select()
    .from(editorUsers)
    .where(eq(editorUsers.email, trimmedEmail))
    .limit(1);
  if (!editor) return null;

  const ok = await verifyPassword(password, editor.passwordHash);
  return ok ? { email: editor.email } : null;
}

const accountProfileSchema = z.object({
  firstName: z.string().trim().max(100),
  lastName: z.string().trim().max(100),
  position: z.string().trim().max(120),
});

export interface AccountProfile {
  firstName: string;
  lastName: string;
  position: string;
}

export async function getAccountProfile(
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  runtimeEnv?: AdminRuntimeEnv,
): Promise<AccountProfile> {
  const db = await getDb(runtimeEnv);
  const identifier = actor.githubLogin.trim().toLowerCase();

  if (actor.role === 'editor') {
    const [row] = await db
      .select({
        firstName: editorUsers.firstName,
        lastName: editorUsers.lastName,
        position: editorUsers.position,
      })
      .from(editorUsers)
      .where(eq(editorUsers.email, identifier))
      .limit(1);
    return {
      firstName: row?.firstName ?? '',
      lastName: row?.lastName ?? '',
      position: row?.position ?? '',
    };
  }

  const [row] = await db
    .select({
      firstName: adminUsers.firstName,
      lastName: adminUsers.lastName,
      position: adminUsers.position,
    })
    .from(adminUsers)
    .where(eq(adminUsers.githubLogin, identifier))
    .limit(1);
  return {
    firstName: row?.firstName ?? '',
    lastName: row?.lastName ?? '',
    position: row?.position ?? '',
  };
}

export async function getArticleVerifierName(
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  runtimeEnv?: AdminRuntimeEnv,
): Promise<string | null> {
  const profile = await getAccountProfile(actor, runtimeEnv);
  const name = [profile.firstName.trim(), profile.lastName.trim()].filter(Boolean).join(' ');
  return name || (actor.role === 'admin' ? `@${actor.githubLogin}` : null);
}

export async function resolveArticleVerification(
  action: string,
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  runtimeEnv?: AdminRuntimeEnv,
): Promise<string | null | undefined> {
  if (action === 'unchanged') return undefined;
  if (action === 'remove' || action === 'clear') return null;
  if (action !== 'verify') throw new Error('Invalid verification action.');
  const name = await getArticleVerifierName(actor, runtimeEnv);
  if (!name) throw new Error('Add your name in Account settings before verifying an article.');
  return name;
}

export async function updateAccountProfile(
  actor: { githubLogin: string; role: 'admin' | 'editor' },
  input: z.input<typeof accountProfileSchema>,
  runtimeEnv?: AdminRuntimeEnv,
): Promise<AccountProfile> {
  const data = accountProfileSchema.parse(input);
  const db = await getDb(runtimeEnv);
  const identifier = actor.githubLogin.trim().toLowerCase();

  if (actor.role === 'editor') {
    const updated = await db
      .update(editorUsers)
      .set({
        firstName: data.firstName || null,
        lastName: data.lastName || null,
        position: data.position || null,
      })
      .where(eq(editorUsers.email, identifier))
      .returning({ id: editorUsers.id });
    if (updated.length === 0) {
      throw new Error('Editor account not found.');
    }
  } else {
    await db
      .insert(adminUsers)
      .values({
        githubLogin: identifier,
        role: 'admin',
        firstName: data.firstName || null,
        lastName: data.lastName || null,
        position: data.position || null,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: adminUsers.githubLogin,
        set: {
          firstName: data.firstName || null,
          lastName: data.lastName || null,
          position: data.position || null,
        },
      });
  }

  await recordAudit(db, {
    actorLogin: identifier,
    action: 'update',
    entityType: actor.role === 'editor' ? 'editor_user' : 'admin_user',
    entityId: identifier,
    summary: `Updated account profile for ${identifier}`,
  });

  return data;
}

