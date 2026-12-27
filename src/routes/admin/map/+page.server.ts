import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  createMapBuilding,
  deleteMapBuilding,
  deleteMapCollege,
  deleteMapGate,
  deleteMapLocation,
  deleteMapPark,
  updateMapBuilding,
  updateMapBuildings,
  updateMapLabels,
  updateMapConfigPaths,
  upsertMapCollege,
  upsertMapGate,
  upsertMapLocation,
  upsertMapPark,
} from '#lib/server/repositories/admin';
import { CampusNotFoundError, loadMapDataset } from '#lib/server/repositories/map';

// Keep SVG rendering and the editor's geometry calculations off the Worker.
export const ssr = false;

function slugifyId(raw: string, prefix: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `${prefix}-${crypto.randomUUID().slice(0, 6)}`
  );
}

function parseKeywords(raw: FormDataEntryValue | null): string[] {
  return String(raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveActionCampusId(form: FormData, url: URL): string {
  return String(form.get('campusId') ?? '').trim() || url.searchParams.get('campus')?.trim() || 'main';
}

export const load: PageServerLoad = async ({ platform, url }) => {
  const campusId = url.searchParams.get('campus')?.trim() || 'main';
  try {
    return await loadMapDataset(platform?.env, undefined, campusId, { includeUnpublished: true });
  } catch (err) {
    if (err instanceof CampusNotFoundError) {
      throw error(404, err.message);
    }
    throw err;
  }
};

export const actions: Actions = {
  createBuilding: async ({ request, locals, platform, url }) => {
    const form = await request.formData();
    const campusId = resolveActionCampusId(form, url);
    const name = String(form.get('name') ?? '').trim();
    const rawId = String(form.get('id') ?? '').trim();
    const defaultPrefix = campusId === 'main' ? 'bldg' : `${campusId}-bldg`;
    const baseId = rawId ? slugifyId(rawId, defaultPrefix) : slugifyId(name, defaultPrefix);
    const id = !rawId && campusId !== 'main' && !baseId.startsWith(`${campusId}-`) ? `${campusId}-${baseId}` : baseId;
    const floorsRaw = String(form.get('floors') ?? '').trim();
    try {
      await createMapBuilding(
        {
          id,
          campusId,
          name,
          shortLabel: String(form.get('shortLabel') ?? '').trim() || name.slice(0, 8).toUpperCase(),
          interactive: form.get('interactive') === 'on',
          floors: floorsRaw ? Number(floorsRaw) : null,
          summary: String(form.get('summary') ?? '').trim(),
          svgPath: String(form.get('svgPath') ?? ''),
          centerX: Number(form.get('centerX') ?? 0),
          centerY: Number(form.get('centerY') ?? 0),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { saved: true, createdBuildingId: id };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to create building' });
    }
  },

  saveBuilding: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const floorsRaw = String(form.get('floors') ?? '').trim();
    const svgPathRaw = form.get('svgPath');
    const centerXRaw = form.get('centerX');
    const centerYRaw = form.get('centerY');
    try {
      await updateMapBuilding(
        {
          id: String(form.get('id') ?? ''),
          name: String(form.get('name') ?? ''),
          shortLabel: String(form.get('shortLabel') ?? ''),
          interactive: form.get('interactive') === 'on',
          floors: floorsRaw ? Number(floorsRaw) : null,
          summary: String(form.get('summary') ?? ''),
          ...(typeof svgPathRaw === 'string' && svgPathRaw.trim() ? { svgPath: svgPathRaw } : {}),
          ...(typeof centerXRaw === 'string' && centerXRaw.trim() ? { centerX: Number(centerXRaw) } : {}),
          ...(typeof centerYRaw === 'string' && centerYRaw.trim() ? { centerY: Number(centerYRaw) } : {}),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to update building' });
    }
  },

  deleteBuilding: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await deleteMapBuilding(
        String(form.get('id') ?? ''),
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { deleted: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete building' });
    }
  },

  saveCollege: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const buildingId = String(form.get('buildingId') ?? '').trim();
    const name = String(form.get('name') ?? '').trim();
    const rawId = String(form.get('collegeId') ?? '').trim();
    const collegeId = rawId || slugifyId(name, 'col');
    try {
      await upsertMapCollege(
        {
          buildingId,
          collegeId,
          name,
          keywords: parseKeywords(form.get('keywords')),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save college' });
    }
  },

  deleteCollege: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await deleteMapCollege(
        String(form.get('buildingId') ?? ''),
        String(form.get('collegeId') ?? ''),
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { deleted: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete college' });
    }
  },

  saveLocation: async ({ request, locals, platform }) => {
    const form = await request.formData();
    const buildingId = String(form.get('buildingId') ?? '').trim();
    const rawId = String(form.get('locationId') ?? '').trim();
    const name = String(form.get('name') ?? '').trim();
    const locationId = rawId || slugifyId(name, 'loc');

    try {
      await upsertMapLocation(
        {
          buildingId,
          locationId,
          name,
          floor: String(form.get('floor') ?? '') || undefined,
          category: String(form.get('category') ?? ''),
          keywords: parseKeywords(form.get('keywords')),
          notes: String(form.get('notes') ?? '') || undefined,
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save location' });
    }
  },

  deleteLocation: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await deleteMapLocation(
        String(form.get('buildingId') ?? ''),
        String(form.get('locationId') ?? ''),
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { deleted: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete location' });
    }
  },

  savePark: async ({ request, locals, platform, url }) => {
    const form = await request.formData();
    const campusId = resolveActionCampusId(form, url);
    const rawId = String(form.get('id') ?? '').trim();
    try {
      const id = await upsertMapPark(
        {
          ...(rawId ? { id: Number(rawId) } : { campusId }),
          name: String(form.get('name') ?? ''),
          svgPath: String(form.get('svgPath') ?? ''),
          centerX: Number(form.get('centerX') ?? 0),
          centerY: Number(form.get('centerY') ?? 0),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { saved: true, savedParkId: id };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save park' });
    }
  },

  deletePark: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await deleteMapPark(
        Number(form.get('id') ?? 0),
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { deleted: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete park' });
    }
  },

  saveGate: async ({ request, locals, platform, url }) => {
    const form = await request.formData();
    const campusId = resolveActionCampusId(form, url);
    const rawId = String(form.get('id') ?? '').trim();
    try {
      const id = await upsertMapGate(
        {
          ...(rawId ? { id: Number(rawId) } : { campusId }),
          ...(form.has('kind') ? { kind: String(form.get('kind')) as 'gate' | 'building-entrance' } : {}),
          name: String(form.get('name') ?? ''),
          x: Number(form.get('x') ?? 0),
          y: Number(form.get('y') ?? 0),
        },
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { saved: true, savedGateId: id };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save gate' });
    }
  },

  deleteGate: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await deleteMapGate(
        Number(form.get('id') ?? 0),
        locals.adminUser!.githubLogin,
        platform?.env,
      );
      return { deleted: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to delete gate' });
    }
  },

  savePaths: async ({ request, locals, platform, url }) => {
    const form = await request.formData();
    const campusId = resolveActionCampusId(form, url);
    try {
      const paths = JSON.parse(String(form.get('pathsJson') ?? '[]'));
      if (!Array.isArray(paths)) throw new Error('Invalid paths payload.');
      await updateMapConfigPaths({ campusId, paths }, locals.adminUser!.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to update walkways' });
    }
  },

  saveAll: async ({ request, locals, platform, url }) => {
    const form = await request.formData();
    const campusId = resolveActionCampusId(form, url);
    const actor = locals.adminUser!.githubLogin;
    try {
      const payload = JSON.parse(String(form.get('payloadJson') ?? '{}')) as {
        createdBuildings?: Array<{
          id?: string;
          name: string;
          shortLabel: string;
          interactive: boolean;
          floors: number | null;
          summary: string;
          svgPath: string;
          centerX: number;
          centerY: number;
        }>;
        updatedBuildings?: Array<{
          id: string;
          name: string;
          shortLabel: string;
          interactive: boolean;
          floors: number | null;
          summary: string;
          svgPath: string;
          centerX: number;
          centerY: number;
        }>;
        deletedBuildingIds?: string[];
        createdParks?: Array<{ name: string; svgPath: string; centerX: number; centerY: number }>;
        updatedParks?: Array<{ id: number; name: string; svgPath: string; centerX: number; centerY: number }>;
        deletedParkIds?: number[];
        createdGates?: Array<{ name: string; x: number; y: number; kind?: 'gate' | 'building-entrance' }>;
        updatedGates?: Array<{ id: number; name: string; x: number; y: number; kind?: 'gate' | 'building-entrance' }>;
        deletedGateIds?: number[];
        labels?: unknown;
        perimeterPath?: string;
        paths?: string[];
        campus2Paths?: string[];
        waterPaths?: string[];
      };

      for (const b of payload.createdBuildings ?? []) {
        const defaultPrefix = campusId === 'main' ? 'bldg' : `${campusId}-bldg`;
        const baseId = b.id?.trim() ? slugifyId(b.id, defaultPrefix) : slugifyId(b.name, defaultPrefix);
        const id = !b.id?.trim() && campusId !== 'main' && !baseId.startsWith(`${campusId}-`) ? `${campusId}-${baseId}` : baseId;
        await createMapBuilding(
          {
            id,
            campusId,
            name: b.name,
            shortLabel: b.shortLabel || b.name.slice(0, 8).toUpperCase(),
            interactive: b.interactive,
            floors: b.floors,
            summary: b.summary?.trim() ?? '',
            svgPath: b.svgPath,
            centerX: b.centerX,
            centerY: b.centerY,
          },
          actor,
          platform?.env,
        );
      }
      for (const id of payload.deletedBuildingIds ?? []) {
        await deleteMapBuilding(id, actor, platform?.env);
      }

      for (const p of payload.createdParks ?? []) {
        await upsertMapPark({ ...p, campusId }, actor, platform?.env);
      }
      for (const p of payload.updatedParks ?? []) {
        await upsertMapPark(p, actor, platform?.env);
      }
      for (const id of payload.deletedParkIds ?? []) {
        await deleteMapPark(id, actor, platform?.env);
      }

      for (const g of payload.createdGates ?? []) {
        await upsertMapGate({ ...g, campusId }, actor, platform?.env);
      }
      for (const g of payload.updatedGates ?? []) {
        await upsertMapGate(g, actor, platform?.env);
      }
      for (const id of payload.deletedGateIds ?? []) {
        await deleteMapGate(id, actor, platform?.env);
      }

      if (
        payload.perimeterPath !== undefined ||
        payload.paths !== undefined ||
        payload.campus2Paths !== undefined ||
        payload.waterPaths !== undefined
      ) {
        await updateMapConfigPaths(
          {
            campusId,
            perimeterPath: payload.perimeterPath,
            paths: payload.paths,
            campus2Paths: payload.campus2Paths,
            waterPaths: payload.waterPaths,
          },
          actor,
          platform?.env,
        );
      }

      if (payload.labels !== undefined) {
        await updateMapLabels(payload.labels, actor, platform?.env, campusId);
      }

      await updateMapBuildings(payload.updatedBuildings ?? [], actor, platform?.env, campusId);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to save map changes' });
    }
  },
};
