<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import CampusSwitcher from '#lib/components/campus-map/CampusSwitcher.svelte';
  import { getContext, onMount, tick, untrack } from 'svelte';
  import { Button, Dialog, DropdownMenu } from 'bits-ui';
  import { useUnsavedChangesGuard } from '#lib/unsaved-changes.svelte';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { enhance, type SubmitFunction } from '$app/forms';
  import type { PageProps } from './$types';
  import type { CampusCollege, CampusLabel, CampusLocation, LocationCategory } from '#lib/map-types';
  import { getCollegeShortLabel, getLocationType, groupLocationsByFloor, parseViewBox, type ViewBoxRect } from '#lib/map-search';
  import {
    clientPointToSvg,
    computeCentroid,
    estimateDominantAngle,
    parseEditableVertices,
    parseMultiSubpathPolygons,
    rectToSvgPath,
    serializeMultiSubpathPolygons,
    serializeVertices,
    translateSvgPath,
    type MapPoint,
  } from '#lib/map-editor';
  import { createMapViewport } from '#lib/components/campus-map/viewport.svelte';

  const registerWorkspaceActions = getContext<RegisterWorkspaceActions>(workspaceHeaderActions);
  onMount(() => registerWorkspaceActions(mapSaveControls));

  type ToolMode = 'label' | 'select' | 'transform' | 'rect' | 'polygon' | 'path' | 'river' | 'gate' | 'building-entrance';
  type PathGroup = 'main' | 'campus2' | 'river';
  type Selection =
    | { type: 'building'; id: string }
    | { type: 'label'; index: number; placement: number }
    | { type: 'park'; index: number }
    | { type: 'gate'; index: number }
    | { type: 'path'; group: PathGroup; index: number }
    | null;

  const featureTypes = {
    buildings: { label: 'Buildings', search: 'buildings', icon: 'M4 21V8l8-5 8 5v13M2 21h20M9 21v-5h6v5M9 10h.01M15 10h.01' },
    parks: { label: 'Parks', search: 'parks', icon: 'M12 22v-5M12 2l-5 7h3l-5 7h14l-5-7h3z' },
    gates: { label: 'Gates', search: 'gates', icon: 'M3 21V5h4v16m10 0V5h4v16M7 8h10M7 17h10M12 8v9' },
    entrances: { label: 'Building entrances', search: 'entrances', icon: 'M13 4h6v16h-6M4 12h11m-4-4 4 4-4 4' },
    labels: { label: 'Labels', search: 'labels', icon: 'M4 7V4h16v3M12 4v16M8 20h8' },
    rivers: { label: 'Rivers', search: 'rivers', icon: 'M2 8q2.5-4 5 0t5 0 5 0 5 0M2 16q2.5-4 5 0t5 0 5 0 5 0' },
    walkways: { label: 'Walkways', search: 'walkways', icon: 'M4 20c10 0 3-16 13-16m-7 16c10 0 3-16 11-16' },
  } as const;
  type FeatureType = keyof typeof featureTypes;
  interface FeatureRow {
    key: string;
    name: string;
    target: NonNullable<Selection>;
    type: FeatureType;
    detail?: string;
  }
  type CreationTool = Exclude<ToolMode, 'select' | 'transform'>;
  const drawingTools = [
    { id: 'rect', label: 'Rectangle', activeLabel: 'Draw rectangle', icon: 'M4 6h16v12H4z' },
    { id: 'polygon', label: 'Polygon', activeLabel: 'Draw polygon', icon: 'M12 3 21 9l-3.5 11h-11L3 9z' },
    { id: 'river', label: 'River', activeLabel: 'Draw river', icon: featureTypes.rivers.icon },
    { id: 'path', label: 'Walkway', activeLabel: 'Draw walkway', icon: 'M4 20c10 0 3-16 13-16m-7 16c10 0 3-16 11-16' },
  ] as const;
  const markerTools = [
    { id: 'label', label: 'Label', activeLabel: 'Add label', icon: featureTypes.labels.icon },
    { id: 'gate', label: 'Gate', activeLabel: 'Add gate', icon: 'M3 21V5h4v16m10 0V5h4v16M7 8h10M7 17h10M12 8v9' },
    { id: 'building-entrance', label: 'Building entrance', activeLabel: 'Add building entrance', icon: 'M13 4h6v16h-6M4 12h11m-4-4 4 4-4 4' },
  ] as const;
  const toolButton = 'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:cursor-not-allowed disabled:opacity-45';
  const activeTool = 'border-brand-crimson/30 bg-brand-crimson-wash text-brand-crimson';
  const inactiveTool = 'border-border-subtle bg-canvas-paper text-ink-secondary hover:border-brand-crimson hover:text-ink-primary';
  const featureTypeOptions = Object.keys(featureTypes) as FeatureType[];

  interface PendingShape {
    kind: 'closed' | 'gate' | 'building-entrance';
    svgPath?: string;
    x: number;
    y: number;
  }

  interface HistorySnapshot {
    svgPath: string;
    centerX: number;
    centerY: number;
    labelTransform?: { scale: number; rotation: number };
  }

  const { data, form }: PageProps = $props();
  const activeBounds = $derived(parseViewBox(data.viewBox));
  const viewport = createMapViewport(untrack(() => activeBounds), { minViewBoxWidth: 40 });
  let previousCampusId = untrack(() => data.campus.id);

  function formatViewBox(vb: ViewBoxRect): string {
    return `${vb.x} ${vb.y} ${vb.width} ${vb.height}`;
  }

  let tool = $state<ToolMode>('select');
  let transformMode = $state<'scale' | 'warp'>('scale');
  const isSelectOrTransform = $derived(tool === 'select' || tool === 'transform');
  let selection = $state<Selection>(null);
  let directoryQuery = $state('');
  let searchFromInspector = $state(false);
  let pendingShape = $state<PendingShape | null>(null);
  let createTarget = $state<'building' | 'park'>('building');

  // Staged geometry for the active selection
  let stagedPath = $state('');
  let stagedX = $state(0);
  let stagedY = $state(0);
  let stagedName = $state('');
  let labelScale = $state(1);
  let labelRotation = $state(0);
  let labelBounds = $state<{ x: number; y: number; width: number; height: number; unit: number }>();
  let dragStartDistance = 0;
  let stagedShortLabel = $state('');
  let stagedInteractive = $state(true);
  let stagedFloors = $state('');
  let stagedSummary = $state('');
  const stagedPaths = $state<Record<PathGroup, string[]>>({ main: [], campus2: [], river: [] });
  let stagedPerimeterPath = $state('');
  let editingBoundaries = $state(false);
  let addingBoundary = $state(false);
  let boundaryDrag = $state<{ ring: number; vertex: number } | null>(null);
  const boundaryRings = $derived(parseMultiSubpathPolygons(stagedPerimeterPath || data.perimeterPath) ?? []);
  const drawingLine = $derived(tool === 'path' || tool === 'river');

  function resetPaths() {
    stagedPaths.main = [...data.paths];
    stagedPaths.campus2 = [...data.campus2Paths];
    stagedPaths.river = [...data.waterPaths];
    stagedPerimeterPath = data.perimeterPath;
  }

  function finishBoundaryPolygon() {
    if (polyPoints.length < 3) return;
    const nextRing = serializeVertices(polyPoints, true);
    const current = (stagedPerimeterPath || data.perimeterPath).trim();
    stagedPerimeterPath = current ? `${current} ${nextRing}` : nextRing;
    polyPoints = [];
    cursorPoint = null;
    addingBoundary = false;
  }

  let undoStack = $state<HistorySnapshot[]>([]);
  let redoStack = $state<HistorySnapshot[]>([]);

  // Drawing state
  let rectStart = $state<MapPoint | null>(null);
  let rectCurrent = $state<MapPoint | null>(null);
  let polyPoints = $state<MapPoint[]>([]);
  let cursorPoint = $state<MapPoint | null>(null);

  // Vertex / center / free-transform dragging state
  type TransformHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
  let dragKind = $state<
    | 'vertex'
    | 'center'
    | 'move-shape'
    | 'pending-move'
    | 'label-scale'
    | 'label-rotate'
    | 'pending-scale'
    | 'pending-rotate'
    | 'selected-rotate'
    | 'selected-scale'
    | 'pending-vertex'
    | 'pending-gate'
    | null
  >(null);
  let dragVertexIdx = $state(-1);
  let dragSnapshot = $state<HistorySnapshot | null>(null);
  let dragOrigin = $state<MapPoint | null>(null);
  let dragBasePoints = $state<MapPoint[]>([]);
  let dragBaseBounds = $state<{ minX: number; minY: number; maxX: number; maxY: number } | null>(null);
  let dragHandle = $state<TransformHandle | null>(null);
  let dragRotateCenter = $state<MapPoint | null>(null);
  let dragStartAngle = $state(0);
  let pendingRotation = $state(0);
  let selectedRotation = $state(0);
  let dragBaseRotation = $state(0);
  let dragBaseLocalPoints = $state<MapPoint[]>([]);
  let dragBaseRings = $state<MapPoint[][]>([]);

  function rotatePoint(p: MapPoint, center: MapPoint, angle: number): MapPoint {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    return {
      x: center.x + dx * cos - dy * sin,
      y: center.y + dx * sin + dy * cos,
    };
  }

  function startPendingRotate(e: PointerEvent) {
    if (!pendingParsed || !pendingBounds) return;
    e.stopPropagation();
    const pt = clientPointToSvg(viewport.svgEl ?? null, e.clientX, e.clientY);
    if (!pt) return;
    const center = { x: pendingBounds.cx, y: pendingBounds.cy };
    dragKind = 'pending-rotate';
    dragRotateCenter = center;
    dragStartAngle = Math.atan2(pt.y - center.y, pt.x - center.x);
    dragBaseRotation = pendingRotation;
    dragBasePoints = pendingParsed.points.map((p) => ({ ...p }));
  }

  function startSelectedRotate(e: PointerEvent) {
    if (!selectedPolygons || !selectedBounds) return;
    e.stopPropagation();
    const pt = clientPointToSvg(viewport.svgEl ?? null, e.clientX, e.clientY);
    if (!pt) return;
    const center = { x: selectedBounds.cx, y: selectedBounds.cy };
    dragKind = 'selected-rotate';
    dragRotateCenter = center;
    dragStartAngle = Math.atan2(pt.y - center.y, pt.x - center.x);
    dragBaseRotation = selectedRotation;
    dragBaseRings = selectedPolygons.map((ring) => ring.map((p) => ({ ...p })));
    dragSnapshot = geometrySnapshot();
  }

  const inspectorButton = 'inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-50';
  const inspectorField = 'min-w-0 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
  type BuildingDetailField = 'name' | 'shortLabel' | 'floors' | 'summary';
  let editingDetail = $state<BuildingDetailField | null>(null);
  let detailBefore = '';
  let collegesOpen = $state(false);
  let collegeTrigger: HTMLButtonElement | undefined;
  let collegeMode = $state<'list' | 'edit' | 'add'>('list');
  let colAbbr = $state('');
  const inlineEditTrigger = 'group -mx-1 inline-flex max-w-full cursor-text items-center gap-1 rounded-md px-1 text-left transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson';
  const inlinePencil = 'size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100';
  const pencilPath = 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.623l4.353-1.32a2 2 0 0 0 .83-.5zM15 5l4 4';

  function startDetailEdit(field: BuildingDetailField) {
    detailBefore = { name: stagedName, shortLabel: stagedShortLabel, floors: stagedFloors, summary: stagedSummary }[field];
    editingDetail = field;
    if (field === 'name' && selection?.type === 'label') {
      void tick().then(() => document.querySelector<HTMLInputElement>('input[aria-label="Label name"]')?.select());
    }
  }

  function detailEditKeys(event: KeyboardEvent, multiline = false) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (editingDetail === 'name') stagedName = detailBefore;
      else if (editingDetail === 'shortLabel') stagedShortLabel = detailBefore;
      else if (editingDetail === 'floors') stagedFloors = detailBefore;
      else if (editingDetail === 'summary') stagedSummary = detailBefore;
      editingDetail = null;
    } else if (event.key === 'Enter' && !multiline) {
      event.preventDefault();
      editingDetail = null;
    }
  }
  let locationOpen = $state(false);
  let locationSaving = $state(false);
  let locationError = $state('');
  let locationTrigger: HTMLButtonElement | undefined;
  let addLocationButton = $state<HTMLElement | null>(null);
  let buildingContentRefreshes = 0;

  // Locations & colleges forms
  let locId = $state('');
  let locName = $state('');
  let locFloor = $state('');
  let locCategory = $state<LocationCategory>('offices');
  let locKeywords = $state('');
  let locNotes = $state('');

  let colId = $state('');
  let colName = $state('');
  let colKeywords = $state('');

  // Pending creation fields
  let newId = $state('');
  let newName = $state('');
  let newShortLabel = $state('');
  let newInteractive = $state(true);
  let newFloors = $state('');
  let newSummary = $state('');

  function resetPendingDraft() {
    newId = '';
    newName = '';
    newShortLabel = '';
    newInteractive = true;
    newFloors = '';
    newSummary = '';
  }

  function discardPendingShape() {
    pendingShape = null;
    resetPendingDraft();
  }

  // Named actions omit the campus query. Apply their results in place, including failures.
  function refreshMap(update: (options: { reset: boolean; navigate: boolean }) => Promise<void>) {
    return update({ reset: false, navigate: false });
  }

  const handlePendingSubmit: SubmitFunction = () => async ({ update, result }) => {
    await refreshMap(update);
    if (result.type === 'success') discardPendingShape();
  };

  let deletedBuildingIds = $state<string[]>([]);
  let stagedLabels = $state<CampusLabel[]>([]);
  let deletedParkIds = $state<number[]>([]);
  let deletedGateIds = $state<number[]>([]);
  let newEntrances = $state<Array<{ id: number; name: string; x: number; y: number; kind: 'building-entrance' }>>([]);
  let nextEntranceId = -1;
  let buildingEdits = $state<
    Record<
      string,
      {
        name: string;
        shortLabel: string;
        interactive: boolean;
        floors: number | null;
        summary: string;
        svgPath: string;
        centerX: number;
        centerY: number;
      }
    >
  >({});
  let parkEdits = $state<
    Record<number, { name: string; svgPath: string; centerX: number; centerY: number }>
  >({});
  let gateEdits = $state<Record<number, { name: string; x: number; y: number }>>({});

  $effect(() => {
    const nextBounds = activeBounds;
    const nextCampusId = data.campus.id;
    untrack(() => {
      viewport.setBounds(nextBounds);
      if (nextCampusId !== previousCampusId) {
        previousCampusId = nextCampusId;
        selection = null;
        pendingShape = null;
        directoryQuery = '';
        searchFromInspector = false;
        undoStack = [];
        redoStack = [];
      }
    });
  });

  $effect(() => {
    const { labels } = data;
    if (buildingContentRefreshes) return;
    stagedLabels = [...labels];
    resetPaths();
    deletedBuildingIds = [];
    deletedParkIds = [];
    deletedGateIds = [];
    newEntrances = [];
    nextEntranceId = -1;
    buildingEdits = {};
    parkEdits = {};
    gateEdits = {};
  });

  $effect(() => {
    const svg = viewport.svgEl;
    if (!svg) return;
    return viewport.attachWheelAndTouch(svg);
  });

  $effect(() => {
    const createdId = form?.createdBuildingId;
    if (createdId) {
      untrack(() => {
        pendingShape = null;
        selectBuilding(createdId);
      });
    } else if (form?.saved || form?.deleted) {
      pendingShape = null;
    }
  });

  const visibleBuildings = $derived(
    data.buildings
      .filter((b) => !deletedBuildingIds.includes(b.id))
      .map((b) => {
        const e = buildingEdits[b.id];
        return e
          ? {
              ...b,
              name: e.name,
              shortLabel: e.shortLabel,
              interactive: e.interactive,
              floors: e.floors,
              summary: e.summary,
              svgPath: e.svgPath,
              center: { x: e.centerX, y: e.centerY },
            }
          : b;
      }),
  );

  const visibleParks = $derived(
    data.parks
      .filter((p) => !p.id || !deletedParkIds.includes(p.id))
      .map((p) => {
        const e = p.id ? parkEdits[p.id] : undefined;
        return e
          ? { ...p, name: e.name, svgPath: e.svgPath, center: { x: e.centerX, y: e.centerY } }
          : p;
      }),
  );

  const visibleGates = $derived(
    [...data.gates, ...newEntrances]
      .filter((g) => !g.id || !deletedGateIds.includes(g.id))
      .map((g) => {
        const e = g.id ? gateEdits[g.id] : undefined;
        return e ? { ...g, name: e.name, x: e.x, y: e.y } : g;
      }),
  );

  const selectedBuilding = $derived.by(() => {
    const sel = selection;
    return sel?.type === 'building'
      ? visibleBuildings.find((b) => b.id === sel.id) ?? null
      : null;
  });
  const selectedLabel = $derived(selection?.type === 'label' ? stagedLabels[selection.index] : undefined);
  const currentLabels = $derived.by(() => {
    const sel = selection;
    if (sel?.type !== 'label' || !selectedLabel) return stagedLabels;
    return stagedLabels.map((label, index) => index !== sel.index ? label : {
      ...label,
      name: stagedName.trim() || label.name,
      placements: label.placements.map((point, i) =>
        i === sel.placement ? {
          ...point,
          x: stagedX,
          y: stagedY,
          rotation: labelRotation,
          ...(labelScale !== 1 || point.scale !== undefined ? { scale: labelScale } : {}),
        } : point),
    });
  });
  const labelsDirty = $derived(JSON.stringify(currentLabels) !== JSON.stringify(data.labels));

  const selectedPark = $derived.by(() => {
    const sel = selection;
    return sel?.type === 'park' ? visibleParks[sel.index] ?? null : null;
  });
  const selectedGate = $derived.by(() => {
    const sel = selection;
    return sel?.type === 'gate' ? visibleGates[sel.index] ?? null : null;
  });

  const editablePath = $derived(
    selection && selection.type !== 'gate' ? parseEditableVertices(stagedPath) : null,
  );

  const selectedPolygons = $derived(
    selection && (selection.type === 'building' || selection.type === 'park')
      ? parseMultiSubpathPolygons(stagedPath)
      : null,
  );

  const selectedBounds = $derived.by(() => {
    const outer = selectedPolygons?.[0];
    if (!outer || outer.length === 0) return null;
    const center = computeCentroid(outer);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of outer) {
      const lp = rotatePoint(p, center, -selectedRotation);
      if (lp.x < minX) minX = lp.x;
      if (lp.y < minY) minY = lp.y;
      if (lp.x > maxX) maxX = lp.x;
      if (lp.y > maxY) maxY = lp.y;
    }
    return { minX, minY, maxX, maxY, cx: center.x, cy: center.y };
  });

  const pendingParsed = $derived(
    pendingShape?.kind === 'closed' && pendingShape.svgPath
      ? parseEditableVertices(pendingShape.svgPath)
      : null,
  );

  const pendingBounds = $derived.by(() => {
    if (!pendingParsed || pendingParsed.points.length === 0 || !pendingShape) return null;
    const center = { x: pendingShape.x, y: pendingShape.y };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pendingParsed.points) {
      const lp = rotatePoint(p, center, -pendingRotation);
      if (lp.x < minX) minX = lp.x;
      if (lp.y < minY) minY = lp.y;
      if (lp.x > maxX) maxX = lp.x;
      if (lp.y > maxY) maxY = lp.y;
    }
    return { minX, minY, maxX, maxY, cx: center.x, cy: center.y };
  });

  const pendingCornerRotateZones = $derived.by(() => {
    if (!pendingBounds) return [] as Array<{ id: string; x: number; y: number }>;
    const { minX, minY, maxX, maxY } = pendingBounds;
    const off = 11;
    return [
      { id: 'rot-nw', x: minX - off, y: minY - off },
      { id: 'rot-ne', x: maxX + off, y: minY - off },
      { id: 'rot-se', x: maxX + off, y: maxY + off },
      { id: 'rot-sw', x: minX - off, y: maxY + off },
    ];
  });

  function startSelectedScale(e: PointerEvent, handle: TransformHandle) {
    if (!selectedPolygons || !selectedBounds) return;
    e.stopPropagation();
    const center = { x: selectedBounds.cx, y: selectedBounds.cy };
    dragKind = 'selected-scale';
    dragHandle = handle;
    dragRotateCenter = center;
    dragBaseRotation = selectedRotation;
    dragBaseBounds = { minX: selectedBounds.minX, minY: selectedBounds.minY, maxX: selectedBounds.maxX, maxY: selectedBounds.maxY };
    dragBaseRings = selectedPolygons.map((ring) => ring.map((p) => rotatePoint(p, center, -selectedRotation)));
    dragSnapshot = geometrySnapshot();
  }

  function transformHandlesForBounds(bounds: { minX: number; minY: number; maxX: number; maxY: number }) {
    const { minX, minY, maxX, maxY } = bounds;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    return [
      { id: 'nw' as TransformHandle, x: minX, y: minY, cursor: 'cursor-nwse-resize' },
      { id: 'n' as TransformHandle, x: midX, y: minY, cursor: 'cursor-ns-resize' },
      { id: 'ne' as TransformHandle, x: maxX, y: minY, cursor: 'cursor-nesw-resize' },
      { id: 'e' as TransformHandle, x: maxX, y: midY, cursor: 'cursor-ew-resize' },
      { id: 'se' as TransformHandle, x: maxX, y: maxY, cursor: 'cursor-nwse-resize' },
      { id: 's' as TransformHandle, x: midX, y: maxY, cursor: 'cursor-ns-resize' },
      { id: 'sw' as TransformHandle, x: minX, y: maxY, cursor: 'cursor-nesw-resize' },
      { id: 'w' as TransformHandle, x: minX, y: midY, cursor: 'cursor-ew-resize' },
    ];
  }

  const pendingTransformHandles = $derived.by(() => {
    if (!pendingBounds) return [] as Array<{ id: TransformHandle; x: number; y: number; cursor: string }>;
    return transformHandlesForBounds(pendingBounds);
  });

  const selectedTransformHandles = $derived.by(() => {
    if (!selectedBounds) return [] as Array<{ id: TransformHandle; x: number; y: number; cursor: string }>;
    return transformHandlesForBounds(selectedBounds);
  });

  function isNearPolygonStart(pt: MapPoint): boolean {
    if (tool !== 'polygon' || polyPoints.length < 3) return false;
    const first = polyPoints[0]!;
    return Math.hypot(pt.x - first.x, pt.y - first.y) <= 12;
  }

  function commitActiveEditsToMap() {
    const sel = selection;
    if (!sel) return;
    if (sel.type === 'label') {
      stagedLabels = currentLabels;
    } else if (sel.type === 'building') {
      const orig = data.buildings.find((b) => b.id === sel.id);
      if (!orig) return;
      const floors = stagedFloors.trim() ? Number(stagedFloors.trim()) : null;
      const changed =
        stagedPath !== orig.svgPath ||
        stagedX !== orig.center.x ||
        stagedY !== orig.center.y ||
        stagedName !== orig.name ||
        stagedShortLabel !== orig.shortLabel ||
        stagedInteractive !== (orig.interactive !== false) ||
        floors !== (orig.floors ?? null) ||
        stagedSummary !== orig.summary;
      if (changed) {
        buildingEdits = {
          ...buildingEdits,
          [orig.id]: {
            name: stagedName,
            shortLabel: stagedShortLabel,
            interactive: stagedInteractive,
            floors,
            summary: stagedSummary,
            svgPath: stagedPath,
            centerX: stagedX,
            centerY: stagedY,
          },
        };
      }
    } else if (sel.type === 'park') {
      const p = visibleParks[sel.index];
      if (!p?.id) return;
      parkEdits = {
        ...parkEdits,
        [p.id]: { name: stagedName, svgPath: stagedPath, centerX: stagedX, centerY: stagedY },
      };
    } else if (sel.type === 'gate') {
      const g = visibleGates[sel.index];
      if (!g?.id) return;
      gateEdits = {
        ...gateEdits,
        [g.id]: { name: stagedName, x: stagedX, y: stagedY },
      };
    }
  }

  const changedPaths = $derived({
    ...(stagedPerimeterPath && stagedPerimeterPath !== data.perimeterPath ? { perimeterPath: stagedPerimeterPath } : {}),
    ...(JSON.stringify(stagedPaths.main) !== JSON.stringify(data.paths) ? { paths: stagedPaths.main } : {}),
    ...(JSON.stringify(stagedPaths.campus2) !== JSON.stringify(data.campus2Paths) ? { campus2Paths: stagedPaths.campus2 } : {}),
    ...(JSON.stringify(stagedPaths.river) !== JSON.stringify(data.waterPaths) ? { waterPaths: stagedPaths.river } : {}),
  });

  const isCurrentDirty = $derived.by(() => {
    if (selection?.type === 'building' && selectedBuilding) {
      return (
        stagedPath !== selectedBuilding.svgPath ||
        stagedX !== selectedBuilding.center.x ||
        stagedY !== selectedBuilding.center.y ||
        stagedName !== selectedBuilding.name ||
        stagedShortLabel !== selectedBuilding.shortLabel ||
        stagedInteractive !== (selectedBuilding.interactive !== false) ||
        stagedFloors !== (selectedBuilding.floors ? String(selectedBuilding.floors) : '') ||
        stagedSummary !== selectedBuilding.summary
      );
    }
    if (selection?.type === 'park' && selectedPark) {
      return (
        stagedName !== selectedPark.name ||
        stagedPath !== selectedPark.svgPath ||
        stagedX !== selectedPark.center.x ||
        stagedY !== selectedPark.center.y
      );
    }
    if (selection?.type === 'gate' && selectedGate) {
      return (
        stagedName !== selectedGate.name ||
        stagedX !== selectedGate.x ||
        stagedY !== selectedGate.y
      );
    }
    return false;
  });

  const isStagedDirty = $derived(
    labelsDirty ||
      Object.keys(changedPaths).length > 0 ||
      isCurrentDirty ||
      deletedBuildingIds.length > 0 ||
      deletedParkIds.length > 0 ||
      deletedGateIds.length > 0 ||
      newEntrances.length > 0 ||
      Object.keys(buildingEdits).length > 0 ||
      Object.keys(parkEdits).length > 0 ||
      Object.keys(gateEdits).length > 0,
  );

  const universalPayload = $derived.by(() => {
    const mergedBuildings = { ...buildingEdits };
    if (selection?.type === 'building' && selectedBuilding && isCurrentDirty) {
      mergedBuildings[selectedBuilding.id] = {
        name: stagedName,
        shortLabel: stagedShortLabel,
        interactive: stagedInteractive,
        floors: stagedFloors.trim() ? Number(stagedFloors.trim()) : null,
        summary: stagedSummary,
        svgPath: stagedPath,
        centerX: stagedX,
        centerY: stagedY,
      };
    }
    const mergedParks = { ...parkEdits };
    if (selection?.type === 'park' && selectedPark?.id && isCurrentDirty) {
      mergedParks[selectedPark.id] = {
        name: stagedName,
        svgPath: stagedPath,
        centerX: stagedX,
        centerY: stagedY,
      };
    }
    const mergedGates = { ...gateEdits };
    if (selection?.type === 'gate' && selectedGate?.id && isCurrentDirty) {
      mergedGates[selectedGate.id] = { name: stagedName, x: stagedX, y: stagedY };
    }

    return JSON.stringify({
      updatedBuildings: Object.entries(mergedBuildings)
        .filter(([id]) => !deletedBuildingIds.includes(id))
        .map(([id, b]) => ({ id, ...b })),
      deletedBuildingIds,
      updatedParks: Object.entries(mergedParks)
        .filter(([id]) => !deletedParkIds.includes(Number(id)))
        .map(([id, p]) => ({ id: Number(id), ...p })),
      deletedParkIds,
      createdGates: newEntrances.map((entrance) => {
        const edit = mergedGates[entrance.id];
        return { name: edit?.name ?? entrance.name, x: edit?.x ?? entrance.x, y: edit?.y ?? entrance.y, kind: entrance.kind };
      }),
      updatedGates: Object.entries(mergedGates)
        .filter(([id]) => Number(id) > 0 && !deletedGateIds.includes(Number(id)))
        .map(([id, g]) => ({ id: Number(id), ...g })),
      deletedGateIds,
      ...(labelsDirty ? { labels: currentLabels } : {}),
      ...changedPaths,
    });
  });

  let saveError = $state('');
  let saving = $state(false);
  function saveStagedChanges() {
    const formEl = document.getElementById('universal-save-form') as HTMLFormElement | null;
    formEl?.requestSubmit();
  }

  useUnsavedChangesGuard(() => isStagedDirty || Boolean(pendingShape));

  function discardStagedChanges() {
    saveError = '';
    stagedLabels = [...data.labels];
    resetPaths();
    deletedBuildingIds = [];
    deletedParkIds = [];
    deletedGateIds = [];
    newEntrances = [];
    nextEntranceId = -1;
    buildingEdits = {};
    parkEdits = {};
    gateEdits = {};
    pendingShape = null;
    selection = null;
    clearHistory();
  }

  function pathName(group: PathGroup, index: number) {
    const campus = group === 'campus2' ? 'Campus 2' : data.campus.name;
    return `${campus} ${group === 'river' ? 'River' : 'Walkway'} #${index + 1}`;
  }

  function pathRows(group: PathGroup): FeatureRow[] {
    return stagedPaths[group].map((_, index) => ({
      key: `${group}:${index}`,
      name: pathName(group, index),
      target: { type: 'path', group, index },
      type: group === 'river' ? 'rivers' : 'walkways',
    }));
  }

  const markerRows = $derived(visibleGates.map((marker, index): FeatureRow => ({
    key: `gate:${marker.id ?? index}`,
    name: marker.name,
    target: { type: 'gate', index },
    type: marker.kind === 'building-entrance' ? 'entrances' : 'gates',
  })));
  const featureRows = $derived<Record<FeatureType, FeatureRow[]>>({
    buildings: visibleBuildings.map((building) => ({
      key: building.id,
      name: building.name,
      target: { type: 'building', id: building.id },
      type: 'buildings',
      detail: `${building.locations.length} ${building.locations.length === 1 ? 'location' : 'locations'}`,
    })),
    parks: visibleParks.map((park, index) => ({
      key: `park:${park.id ?? index}`,
      name: park.name,
      target: { type: 'park', index },
      type: 'parks',
    })),
    gates: markerRows.filter((_, index) => visibleGates[index]?.kind !== 'building-entrance'),
    entrances: markerRows.filter((_, index) => visibleGates[index]?.kind === 'building-entrance'),
    labels: stagedLabels.map((label, index) => ({
      key: `label:${label.id}`, name: label.name,
      target: { type: 'label', index, placement: 0 }, type: 'labels',
    })),
    walkways: [...pathRows('main'), ...pathRows('campus2')],
    rivers: pathRows('river'),
  });
  const searchLabel = 'Search map features';
  const filteredFeatures = $derived.by(() => {
    const query = directoryQuery.trim().toLowerCase();
    return featureTypeOptions.flatMap((type) => featureRows[type]).filter(({ name, target }) =>
      !query || name.toLowerCase().includes(query) || (target.type === 'building' && target.id.toLowerCase().includes(query)),
    );
  });

  function openFeature(row: FeatureRow) {
    searchFromInspector = false;
    const target = row.target;
    switch (target.type) {
      case 'building': selectBuilding(target.id); break;
      case 'label': selectLabel(target.index, target.placement); break;
      case 'park': selectPark(target.index); break;
      case 'gate': selectGate(target.index); break;
      case 'path': selectPath(target.index, target.group); break;
    }
  }

  function clearHistory() {
    selectedRotation = 0;
    undoStack = [];
    redoStack = [];
  }

  function pushSnapshot(snap: HistorySnapshot) {
    undoStack = [...undoStack, snap];
    redoStack = [];
  }

  function updateSelectedPath(nextPath: string) {
    const sel = selection;
    if (sel?.type !== 'path') return;
    stagedPaths[sel.group][sel.index] = nextPath;
  }

  function geometrySnapshot(): HistorySnapshot {
    return {
      svgPath: stagedPath,
      centerX: stagedX,
      centerY: stagedY,
      ...(selectedLabel ? { labelTransform: { scale: labelScale, rotation: labelRotation } } : {}),
    };
  }

  $effect(() => {
    const svg = viewport.svgEl;
    if (!svg || tool !== 'select' || selection?.type !== 'label' || !currentLabels[selection.index]?.name) {
      labelBounds = undefined;
      return;
    }
    const text = svg.querySelector<SVGTextElement>('[data-active-label]');
    if (!text || !svg.clientWidth || !svg.clientHeight) return;
    const { x, y, width, height } = text.getBBox();
    const unit = Math.max(viewport.viewBox.width / svg.clientWidth, viewport.viewBox.height / svg.clientHeight);
    labelBounds = { x, y, width, height, unit };
  });

  function startLabelTransform(event: PointerEvent, kind: 'label-scale' | 'label-rotate') {
    if (event.button !== 0) return;
    const point = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (!point) return;
    event.stopPropagation();
    viewport.svgEl?.setPointerCapture(event.pointerId);
    dragSnapshot = geometrySnapshot();
    dragKind = kind;
    dragStartAngle = Math.atan2(point.y - stagedY, point.x - stagedX);
    dragStartDistance = Math.hypot(point.x - stagedX, point.y - stagedY);
  }

  function applySnapshot(snap: HistorySnapshot) {
    if (snap.labelTransform) {
      labelScale = snap.labelTransform.scale;
      labelRotation = snap.labelTransform.rotation;
    }
    stagedPath = snap.svgPath;
    stagedX = snap.centerX;
    stagedY = snap.centerY;
    updateSelectedPath(snap.svgPath);
  }

  function undo() {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    redoStack = [...redoStack, geometrySnapshot()];
    undoStack = undoStack.slice(0, -1);
    applySnapshot(prev);
  }

  function redo() {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    undoStack = [...undoStack, geometrySnapshot()];
    redoStack = redoStack.slice(0, -1);
    applySnapshot(next);
  }

  function selectBuilding(id: string) {
    commitActiveEditsToMap();
    const b = visibleBuildings.find((item) => item.id === id);
    if (!b) return;
    pendingShape = null;
    selection = { type: 'building', id: b.id };
    editingDetail = null;
    collegesOpen = false;
    locationOpen = false;
    locationTrigger = undefined;
    stagedName = b.name;
    stagedShortLabel = b.shortLabel;
    stagedInteractive = b.interactive !== false;
    stagedFloors = b.floors ? String(b.floors) : '';
    stagedSummary = b.summary;
    stagedPath = b.svgPath;
    stagedX = b.center.x;
    stagedY = b.center.y;
    resetLocation();
    resetCollege();
    clearHistory();
    const rings = parseMultiSubpathPolygons(b.svgPath);
    if (rings?.[0]) selectedRotation = estimateDominantAngle(rings[0]);
  }

  function selectPark(index: number) {
    commitActiveEditsToMap();
    const p = visibleParks[index];
    if (!p) return;
    pendingShape = null;
    selection = { type: 'park', index };
    stagedName = p.name;
    stagedPath = p.svgPath;
    stagedX = p.center.x;
    stagedY = p.center.y;
    clearHistory();
    const rings = parseMultiSubpathPolygons(p.svgPath);
    if (rings?.[0]) selectedRotation = estimateDominantAngle(rings[0]);
  }

  function selectLabel(index: number, placement = 0) {
    commitActiveEditsToMap();
    const label = stagedLabels[index];
    const point = label?.placements[placement];
    if (!label || !point) return;
    pendingShape = null;
    editingDetail = null;
    selection = { type: 'label', index, placement };
    stagedName = label.name;
    labelScale = point.scale ?? 1;
    labelRotation = point.rotation;
    stagedPath = '';
    stagedX = point.x;
    stagedY = point.y;
    clearHistory();
  }

  function selectGate(index: number) {
    commitActiveEditsToMap();
    const g = visibleGates[index];
    if (!g) return;
    pendingShape = null;
    selection = { type: 'gate', index };
    stagedName = g.name;
    stagedPath = '';
    stagedX = g.x;
    stagedY = g.y;
    clearHistory();
  }

  function selectPath(index: number, group: PathGroup = 'main') {
    commitActiveEditsToMap();
    const p = stagedPaths[group][index];
    if (p === undefined) return;
    pendingShape = null;
    selection = { type: 'path', group, index };
    stagedPath = p;
    stagedX = 0;
    stagedY = 0;
    clearHistory();
  }

  function resetLocation() {
    locId = '';
    locName = '';
    locFloor = '';
    locCategory = 'offices';
    locKeywords = '';
    locNotes = '';
  }

  onMount(() => {
    const building = data.buildings.find((item) => item.id === page.url.searchParams.get('building'));
    if (!building) return;
    selectBuilding(building.id);
    const location = building.locations.find((item) => item.id === page.url.searchParams.get('location'));
    if (location) openLocationEditor(location);
  });

  function openLocationEditor(loc?: CampusLocation, trigger?: HTMLButtonElement) {
    locationTrigger = trigger;
    locationError = '';
    resetLocation();
    if (loc) editLocation(loc);
    locationOpen = true;
  }

  function editLocation(loc: CampusLocation) {
    locId = loc.id;
    locName = loc.name;
    locFloor = loc.floor ?? '';
    locCategory = loc.category;
    locKeywords = (loc.keywords ?? []).join(', ');
    locNotes = loc.notes ?? '';
  }

  function selectCollege(college?: CampusCollege) {
    const match = college?.name.match(/\(([^)]+)\)\s*$/);
    colId = college?.id ?? '';
    colName = match ? college!.name.slice(0, match.index).trim() : (college?.name ?? '');
    colAbbr = match?.[1]?.trim() ?? '';
    colKeywords = (college?.keywords ?? []).join(', ');
    collegeMode = college ? 'edit' : 'add';
  }

  function openCollegeEditor(college: CampusCollege | undefined, trigger: HTMLButtonElement) {
    collegeTrigger = trigger;
    selectCollege(college);
    collegesOpen = true;
  }

  function resetCollege() {
    colId = '';
    colName = '';
    colKeywords = '';
    colAbbr = '';
  }

  async function refreshBuildingContents(update: Parameters<typeof refreshMap>[0]) {
    // Refresh the saved locations and colleges without clearing pending map edits.
    buildingContentRefreshes += 1;
    try {
      await refreshMap(update);
      await tick();
    } finally {
      buildingContentRefreshes -= 1;
    }
  }

  function setTool(next: ToolMode) {
    tool = next;
    rectStart = null;
    rectCurrent = null;
    polyPoints = [];
    cursorPoint = null;
  }

  function startPendingClosed(svgPath: string, center: MapPoint) {
    selection = null;
    pendingRotation = 0;
    pendingShape = { kind: 'closed', svgPath, x: center.x, y: center.y };
    createTarget = 'building';
    newId = '';
    newName = '';
    newShortLabel = '';
    newInteractive = true;
    newFloors = '';
    newSummary = '';
    tool = 'select';
  }

  function finishPolyOrPath() {
    if (polyPoints.length < 2) {
      polyPoints = [];
      return;
    }
    if (tool === 'polygon') {
      if (polyPoints.length < 3) return;
      const svgPath = serializeVertices(polyPoints, true);
      const center = computeCentroid(polyPoints);
      polyPoints = [];
      startPendingClosed(svgPath, center);
    } else if (drawingLine) {
      const group = tool === 'river' ? 'river' : 'main';
      const count = stagedPaths[group].push(serializeVertices(polyPoints, false));
      setTool('select');
      selectPath(count - 1, group);
    }
  }

  function beginMoveActiveShape(event: PointerEvent) {
    if (tool !== 'select' || !stagedPath) return;
    const pt = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (!pt) return;
    event.stopPropagation();
    dragKind = 'move-shape';
    dragOrigin = pt;
    dragSnapshot = geometrySnapshot();
  }

  function handleCanvasPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    const pt = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (!pt) return;

    if (editingBoundaries && addingBoundary && pt) {
      polyPoints = [...polyPoints, pt];
      return;
    }

    if (tool === 'rect') {
      rectStart = pt;
      rectCurrent = pt;
      return;
    }
    if (tool === 'polygon' || drawingLine) {
      if (isNearPolygonStart(pt)) {
        finishPolyOrPath();
        return;
      }
      polyPoints = [...polyPoints, pt];
      return;
    }
    if (tool === 'label') return;
    if (tool === 'gate' || tool === 'building-entrance') {
      commitActiveEditsToMap();
      selection = null;
      pendingShape = { kind: tool, x: pt.x, y: pt.y };
      newName = '';
      tool = 'select';
      return;
    }
    viewport.handlePointerDown(event);
  }

  function placeLabel(event: MouseEvent) {
    if (tool !== 'label') return;
    event.stopPropagation();
    const pt = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (!pt) return;
    stagedLabels.push({ id: crypto.randomUUID(), name: 'New label', placements: [{ x: pt.x, y: pt.y, rotation: 0 }] });
    tool = 'select';
    selectLabel(stagedLabels.length - 1);
    startDetailEdit('name');
  }

  function handleCanvasPointerMove(event: PointerEvent) {
    const pt = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (pt) cursorPoint = pt;

    if (pt && dragSnapshot?.labelTransform) {
      const dx = pt.x - stagedX;
      const dy = pt.y - stagedY;
      if (dragKind === 'label-scale' && dragStartDistance > 0) {
        const scale = dragSnapshot.labelTransform.scale * Math.hypot(dx, dy) / dragStartDistance;
        labelScale = Math.max(0.25, Math.min(4, Math.round(scale * 100) / 100));
        return;
      }
      if (dragKind === 'label-rotate') {
        const delta = (Math.atan2(dy, dx) - dragStartAngle) * 180 / Math.PI;
        const degrees = dragSnapshot.labelTransform.rotation + delta;
        const snapped = event.shiftKey ? Math.round(degrees / 15) * 15 : degrees;
        const normalized = snapped - 360 * Math.round(snapped / 360);
        labelRotation = Math.round(normalized * 10) / 10;
        return;
      }
    }

    if (boundaryDrag && pt) {
      const updated = boundaryRings.map((ring, rIdx) =>
        rIdx === boundaryDrag!.ring
          ? ring.map((p, vIdx) => (vIdx === boundaryDrag!.vertex ? pt : p))
          : ring,
      );
      stagedPerimeterPath = serializeMultiSubpathPolygons(updated);
      return;
    }

    if (dragKind === 'vertex' && pt && editablePath && dragVertexIdx >= 0) {
      const updated = editablePath.points.map((p, i) => (i === dragVertexIdx ? pt : p));
      stagedPath = serializeVertices(updated, editablePath.closed);
      updateSelectedPath(stagedPath);
      return;
    }

    if (dragKind === 'center' && pt) {
      stagedX = pt.x;
      stagedY = pt.y;
      return;
    }

    if (dragKind === 'move-shape' && pt && dragOrigin && dragSnapshot) {
      const dx = pt.x - dragOrigin.x;
      const dy = pt.y - dragOrigin.y;
      stagedPath = translateSvgPath(dragSnapshot.svgPath, dx, dy);
      stagedX = Math.round((dragSnapshot.centerX + dx) * 10) / 10;
      stagedY = Math.round((dragSnapshot.centerY + dy) * 10) / 10;
      updateSelectedPath(stagedPath);
      return;
    }

    if (dragKind === 'pending-gate' && pt && pendingShape && pendingShape.kind !== 'closed') {
      pendingShape = { ...pendingShape, x: pt.x, y: pt.y };
      return;
    }

    if (dragKind === 'pending-move' && pt && dragOrigin && pendingShape?.kind === 'closed') {
      const dx = pt.x - dragOrigin.x;
      const dy = pt.y - dragOrigin.y;
      const moved = dragBasePoints.map((p) => ({
        x: Math.round((p.x + dx) * 10) / 10,
        y: Math.round((p.y + dy) * 10) / 10,
      }));
      const center = computeCentroid(moved);
      pendingShape = {
        ...pendingShape,
        svgPath: serializeVertices(moved, true),
        x: center.x,
        y: center.y,
      };
      return;
    }

    if (
      dragKind === 'pending-scale' &&
      pt &&
      dragBaseBounds &&
      dragHandle &&
      dragRotateCenter &&
      pendingShape?.kind === 'closed'
    ) {
      const localPt = rotatePoint(pt, dragRotateCenter, -dragBaseRotation);
      const b = dragBaseBounds;
      let nextMinX = b.minX;
      let nextMaxX = b.maxX;
      let nextMinY = b.minY;
      let nextMaxY = b.maxY;
      if (dragHandle.includes('w')) nextMinX = Math.min(localPt.x, b.maxX - 4);
      if (dragHandle.includes('e')) nextMaxX = Math.max(localPt.x, b.minX + 4);
      if (dragHandle.includes('n')) nextMinY = Math.min(localPt.y, b.maxY - 4);
      if (dragHandle.includes('s')) nextMaxY = Math.max(localPt.y, b.minY + 4);

      const oldW = Math.max(b.maxX - b.minX, 1);
      const oldH = Math.max(b.maxY - b.minY, 1);
      let newW = nextMaxX - nextMinX;
      let newH = nextMaxY - nextMinY;

      if (event.shiftKey) {
        if (dragHandle.length === 2) {
          const scale = Math.max(newW / oldW, newH / oldH);
          newW = oldW * scale;
          newH = oldH * scale;
          if (dragHandle.includes('w')) nextMinX = b.maxX - newW;
          else nextMaxX = b.minX + newW;
          if (dragHandle.includes('n')) nextMinY = b.maxY - newH;
          else nextMaxY = b.minY + newH;
        } else if (dragHandle === 'e' || dragHandle === 'w') {
          const scale = newW / oldW;
          newH = oldH * scale;
          const midY = (b.minY + b.maxY) / 2;
          nextMinY = midY - newH / 2;
          nextMaxY = midY + newH / 2;
        } else {
          const scale = newH / oldH;
          newW = oldW * scale;
          const midX = (b.minX + b.maxX) / 2;
          nextMinX = midX - newW / 2;
          nextMaxX = midX + newW / 2;
        }
      }

      const scaled = dragBaseLocalPoints.map((lp) => {
        const mapped = {
          x: nextMinX + ((lp.x - b.minX) / oldW) * newW,
          y: nextMinY + ((lp.y - b.minY) / oldH) * newH,
        };
        const world = rotatePoint(mapped, dragRotateCenter!, dragBaseRotation);
        return {
          x: Math.round(world.x * 10) / 10,
          y: Math.round(world.y * 10) / 10,
        };
      });
      const center = computeCentroid(scaled);
      pendingShape = {
        ...pendingShape,
        svgPath: serializeVertices(scaled, true),
        x: center.x,
        y: center.y,
      };
      return;
    }

    if (dragKind === 'selected-scale' && pt && dragBaseBounds && dragHandle && dragRotateCenter && dragBaseRings.length > 0) {
      const localPt = rotatePoint(pt, dragRotateCenter, -dragBaseRotation);
      const b = dragBaseBounds;
      let nextMinX = b.minX;
      let nextMaxX = b.maxX;
      let nextMinY = b.minY;
      let nextMaxY = b.maxY;
      if (dragHandle.includes('w')) nextMinX = Math.min(localPt.x, b.maxX - 4);
      if (dragHandle.includes('e')) nextMaxX = Math.max(localPt.x, b.minX + 4);
      if (dragHandle.includes('n')) nextMinY = Math.min(localPt.y, b.maxY - 4);
      if (dragHandle.includes('s')) nextMaxY = Math.max(localPt.y, b.minY + 4);

      const oldW = Math.max(b.maxX - b.minX, 1);
      const oldH = Math.max(b.maxY - b.minY, 1);
      let newW = nextMaxX - nextMinX;
      let newH = nextMaxY - nextMinY;
      if (event.shiftKey && (dragHandle.length === 2)) {
        const ratio = Math.max(newW / oldW, newH / oldH);
        newW = oldW * ratio;
        newH = oldH * ratio;
        if (dragHandle.includes('w')) nextMinX = b.maxX - newW;
        else nextMaxX = b.minX + newW;
        if (dragHandle.includes('n')) nextMinY = b.maxY - newH;
        else nextMaxY = b.minY + newH;
      }

      const scaledRings = dragBaseRings.map((ring) =>
        ring.map((p) => {
          const sx = nextMinX + ((p.x - b.minX) / oldW) * newW;
          const sy = nextMinY + ((p.y - b.minY) / oldH) * newH;
          const world = rotatePoint({ x: sx, y: sy }, dragRotateCenter!, dragBaseRotation);
          return { x: Math.round(world.x * 10) / 10, y: Math.round(world.y * 10) / 10 };
        }),
      );
      const center = computeCentroid(scaledRings[0]!);
      stagedPath = serializeMultiSubpathPolygons(scaledRings);
      stagedX = center.x;
      stagedY = center.y;
      updateSelectedPath(stagedPath);
      return;
    }

    if (dragKind === 'selected-rotate' && pt && dragRotateCenter && dragBaseRings.length > 0) {
      let delta = Math.atan2(pt.y - dragRotateCenter.y, pt.x - dragRotateCenter.x) - dragStartAngle;
      if (event.shiftKey) {
        const snap = Math.PI / 12; // 15 deg increments
        delta = Math.round(delta / snap) * snap;
      }
      selectedRotation = dragBaseRotation + delta;
      const rotatedRings = dragBaseRings.map((ring) =>
        ring.map((p) => {
          const world = rotatePoint(p, dragRotateCenter!, delta);
          return {
            x: Math.round(world.x * 10) / 10,
            y: Math.round(world.y * 10) / 10,
          };
        }),
      );
      const center = computeCentroid(rotatedRings[0]!);
      stagedPath = serializeMultiSubpathPolygons(rotatedRings);
      stagedX = center.x;
      stagedY = center.y;
      updateSelectedPath(stagedPath);
      return;
    }

    if (
      dragKind === 'pending-rotate' &&
      pt &&
      dragRotateCenter &&
      pendingShape?.kind === 'closed'
    ) {
      let delta = Math.atan2(pt.y - dragRotateCenter.y, pt.x - dragRotateCenter.x) - dragStartAngle;
      if (event.shiftKey) {
        const snap = Math.PI / 12; // 15 deg increments
        delta = Math.round(delta / snap) * snap;
      }
      pendingRotation = dragBaseRotation + delta;
      const rotated = dragBasePoints.map((p) => {
        const world = rotatePoint(p, dragRotateCenter!, delta);
        return {
          x: Math.round(world.x * 10) / 10,
          y: Math.round(world.y * 10) / 10,
        };
      });
      const center = computeCentroid(rotated);
      pendingShape = {
        ...pendingShape,
        svgPath: serializeVertices(rotated, true),
        x: center.x,
        y: center.y,
      };
      return;
    }

    if (dragKind === 'pending-vertex' && pt && pendingParsed && dragVertexIdx >= 0 && pendingShape?.kind === 'closed') {
      const updated = pendingParsed.points.map((p, i) => (i === dragVertexIdx ? pt : p));
      const center = computeCentroid(updated);
      pendingShape = {
        ...pendingShape,
        svgPath: serializeVertices(updated, true),
        x: center.x,
        y: center.y,
      };
      return;
    }

    if (tool === 'rect' && rectStart && pt) {
      if (event.shiftKey) {
        const dx = pt.x - rectStart.x;
        const dy = pt.y - rectStart.y;
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        rectCurrent = {
          x: rectStart.x + (dx < 0 ? -side : side),
          y: rectStart.y + (dy < 0 ? -side : side),
        };
      } else {
        rectCurrent = pt;
      }
      return;
    }

    if (isSelectOrTransform || editingBoundaries) {
      viewport.handlePointerMove(event);
    }
  }

  function handleCanvasPointerUp(event: PointerEvent) {
    if (boundaryDrag) {
      boundaryDrag = null;
      return;
    }

    if (dragKind) {
      if (
        dragSnapshot &&
        (dragSnapshot.svgPath !== stagedPath ||
          dragSnapshot.centerX !== stagedX ||
          dragSnapshot.centerY !== stagedY ||
          (dragSnapshot.labelTransform && (dragSnapshot.labelTransform.scale !== labelScale ||
            dragSnapshot.labelTransform.rotation !== labelRotation)))
      ) {
        pushSnapshot(dragSnapshot);
      }
      dragKind = null;
      dragVertexIdx = -1;
      dragSnapshot = null;
      return;
    }

    if (tool === 'rect' && rectStart && rectCurrent) {
      const dx = Math.abs(rectCurrent.x - rectStart.x);
      const dy = Math.abs(rectCurrent.y - rectStart.y);
      if (dx >= 4 && dy >= 4) {
        const svgPath = rectToSvgPath(rectStart.x, rectStart.y, rectCurrent.x, rectCurrent.y);
        const center = computeCentroid([rectStart, rectCurrent]);
        rectStart = null;
        rectCurrent = null;
        startPendingClosed(svgPath, center);
        return;
      }
      rectStart = null;
      rectCurrent = null;
      return;
    }

    if (isSelectOrTransform || editingBoundaries) {
      viewport.handlePointerEnd(event);
    }
  }

  function addVertexAtMidpoint(index: number) {
    if (!editablePath) return;
    const pts = editablePath.points;
    const nextIdx = (index + 1) % pts.length;
    if (!editablePath.closed && nextIdx === 0) return;
    const a = pts[index]!;
    const b = pts[nextIdx]!;
    const mid = {
      x: Math.round(((a.x + b.x) / 2) * 10) / 10,
      y: Math.round(((a.y + b.y) / 2) * 10) / 10,
    };
    pushSnapshot(geometrySnapshot());
    const nextPts = [...pts.slice(0, index + 1), mid, ...pts.slice(index + 1)];
    stagedPath = serializeVertices(nextPts, editablePath.closed);
    updateSelectedPath(stagedPath);
  }

  function removeVertex(index: number) {
    if (!editablePath) return;
    const minPts = editablePath.closed ? 3 : 2;
    if (editablePath.points.length <= minPts) return;
    pushSnapshot(geometrySnapshot());
    const nextPts = editablePath.points.filter((_, i) => i !== index);
    stagedPath = serializeVertices(nextPts, editablePath.closed);
    updateSelectedPath(stagedPath);
  }
</script>

{#snippet editableLines(group: PathGroup)}
  {#each stagedPaths[group] as d, index (index)}
    {@const active = selection?.type === 'path' && selection.group === group && selection.index === index}
    <path
      {d}
      role="button"
      tabindex={tool === 'select' ? 0 : -1}
      aria-label={`Select ${group === 'river' ? 'river' : group === 'campus2' ? 'Campus 2 walkway' : 'walkway'} ${index + 1}`}
      class={tool === 'select' ? active ? 'cursor-move' : 'cursor-pointer hover:stroke-brand-crimson' : ''}
      stroke={active ? 'var(--color-brand-crimson)' : undefined}
      stroke-opacity={active ? 1 : undefined}
      onpointerdown={(event) => {
        if (active) beginMoveActiveShape(event);
      }}
      onclick={(event) => {
        if (tool !== 'select') return;
        event.stopPropagation();
        selectPath(index, group);
      }}
      onkeydown={(event) => {
        if (tool !== 'select' || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        selectPath(index, group);
      }}
    />
  {/each}
{/snippet}

{#snippet inspectorHeader(name: string, kind: string, remove?: () => void, type?: FeatureType, meta?: string, editableName = false)}
  <div class="flex shrink-0 items-start justify-between gap-2 px-4 pt-3.5 pb-3">
    <div class="min-w-0 grow">
      {#if editableName && editingDetail === 'name'}
        <input
          aria-label={`${kind} name`}
          bind:value={stagedName}
          maxlength={kind === 'Label' ? 120 : undefined}
          required
          class="w-full rounded-md border border-brand-crimson bg-canvas-paper px-2 py-0.5 font-heading text-lg font-bold leading-snug text-ink-primary focus:outline-none lg:text-xl"
          onblur={() => (editingDetail = null)}
          onkeydown={(event) => detailEditKeys(event)}
        />
      {:else if editableName}
        <h2 class="break-words font-heading text-lg font-bold leading-snug text-ink-primary lg:text-xl">
          <Button.Root
            type="button"
            onclick={() => startDetailEdit('name')}
            title={`Edit ${kind.toLowerCase()} name`}
            class={inlineEditTrigger}
          >
            <span class="min-w-0 break-words">{name}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class={inlinePencil}><path d={pencilPath} /></svg>
          </Button.Root>
        </h2>
      {:else}
        <h2 class="break-words font-heading text-lg font-bold leading-snug text-ink-primary lg:text-xl">{name}</h2>
      {/if}
      {#if meta || type}<p class="mt-0.5 text-xs text-ink-secondary">{meta ?? kind}</p>{/if}
    </div>
    <div class="flex shrink-0 items-center gap-1">
      {#if remove}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger type="button" aria-label={`More ${kind} actions`} class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-4"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={5} class="geary-popover z-50 rounded-xl border border-border-subtle bg-surface-card p-1 shadow-lg">
              <DropdownMenu.Item class="cursor-pointer rounded-lg px-3 py-2 text-sm text-brand-crimson data-highlighted:bg-brand-crimson-wash"
                onSelect={() => {
                  if (!window.confirm(`Delete “${name}”?`)) return;
                  remove();
                  selection = null;
                }}>Delete {kind}</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      {/if}
      <Button.Root type="button" aria-label="Back to features" title="Back to features"
        class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-border-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
        onclick={() => { commitActiveEditsToMap(); selection = null; }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M18 6 6 18M6 6l12 12" />
        </svg>
      </Button.Root>
    </div>
  </div>
{/snippet}

{#snippet featureButton(row: FeatureRow)}
  <Button.Root type="button" onclick={() => openFeature(row)}
    class="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0 text-ink-muted"><path d={featureTypes[row.type].icon} /></svg>
    <span class="min-w-0 grow break-words">{row.name}</span>
    {#if row.detail}<span class="shrink-0 text-xs font-normal tabular-nums text-ink-secondary">{row.detail}</span>{/if}
  </Button.Root>
{/snippet}



{#snippet mapSaveControls()}
  <div class="hidden w-full flex-wrap items-center gap-2 md:flex lg:w-auto">
    <span role="status" class={`mr-auto inline-flex lg:mr-0 items-center justify-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${
      isStagedDirty || pendingShape ? 'border-brand-crimson/30 bg-brand-crimson-wash text-brand-crimson' : 'border-border-subtle bg-canvas-paper text-ink-secondary'
    }`}>
      <span aria-hidden="true" class={`size-1.5 rounded-full ${isStagedDirty || pendingShape ? 'bg-brand-crimson' : 'bg-emerald-600 [.dark_&]:bg-emerald-400'}`}></span>
      {saving ? 'Saving…' : pendingShape ? 'New shape' : isStagedDirty ? 'Unsaved changes' : 'Saved'}
    </span>
    <Button.Root type="button" onclick={discardStagedChanges} disabled={saving || !isStagedDirty} class={`${toolButton} ${inactiveTool} min-h-11`}>Discard</Button.Root>
    <Button.Root type="button" onclick={saveStagedChanges} disabled={saving || !isStagedDirty || pendingShape?.kind === 'building-entrance'}
      class="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:cursor-not-allowed disabled:opacity-50">Save changes</Button.Root>
  </div>
{/snippet}

<div class="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-border-subtle bg-surface-card p-8 text-center md:hidden">
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-10 text-ink-muted">
    <path d="M9 18l-6 3V6l6-3m0 15 6 3m-6-18 6 3m0 15 6-3V3l-6 3m0 15V6" />
  </svg>
  <p class="font-heading text-base font-bold text-ink-primary">Campus map editor is not available on mobile.</p>
  <p class="max-w-xs text-sm text-ink-secondary">Open this page on a tablet or desktop screen to edit campus map features.</p>
</div>

<div class="hidden min-h-0 flex-1 flex-col gap-3 md:flex">
    <div role="toolbar" aria-label="Map editing tools" class="flex flex-wrap items-center gap-1.5">
      {#if data.campuses.length > 1}
        <div class="mr-0.5 border-r border-border-subtle pr-2">
          <CampusSwitcher
            variant="admin"
            campuses={data.campuses}
            value={data.campus.id}
            onSelect={(nextId) => {
              const href = nextId === 'main' ? '/admin/map' : `/admin/map?${new URLSearchParams({ campus: nextId })}`;
              void goto(href);
            }}
          />
        </div>
      {/if}
      {#if editingBoundaries}
        <div role="group" aria-label="Boundary editor controls" class="flex flex-wrap items-center gap-1.5">
          {#if addingBoundary}
            <Button.Root
              type="button"
              disabled={polyPoints.length < 3}
              onclick={finishBoundaryPolygon}
              class={`${toolButton} ${activeTool}`}
            >
              Finish Boundary ({polyPoints.length})
            </Button.Root>
            <Button.Root
              type="button"
              onclick={() => {
                polyPoints = [];
                cursorPoint = null;
                addingBoundary = false;
              }}
              class={`${toolButton} ${inactiveTool}`}
            >
              Cancel
            </Button.Root>
          {:else}
            <Button.Root
              type="button"
              onclick={() => {
                polyPoints = [];
                cursorPoint = null;
                addingBoundary = true;
              }}
              class={`${toolButton} ${inactiveTool}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d="M12 5v14M5 12h14" /></svg>
              Add Boundary
            </Button.Root>
          {/if}
          <Button.Root
            type="button"
            onclick={() => {
              editingBoundaries = false;
              addingBoundary = false;
              boundaryDrag = null;
              polyPoints = [];
              cursorPoint = null;
            }}
            class={`${toolButton} ${activeTool}`}
          >
            Done
          </Button.Root>
        </div>
      {:else}
      <Button.Root type="button" aria-pressed={tool === 'select'} onclick={() => setTool('select')} class={`${toolButton} ${tool === 'select' ? activeTool : inactiveTool}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d="m5 3 14 10-7 1.5-3 6z" /></svg>
        Select
      </Button.Root>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          type="button"
          aria-pressed={tool === 'transform'}
          title="Transform selected shape"
          class={`${toolButton} w-[124px] shrink-0 justify-between ${tool === 'transform' ? activeTool : inactiveTool}`}
        >
          <span class="inline-flex items-center gap-1.5">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M15 3h6v6M10 14 21 3" /></svg>
            {tool === 'transform' ? (transformMode === 'scale' ? 'Scale' : 'Warp') : 'Transform'}
          </span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-3.5 shrink-0 opacity-70"><path d="m6 9 6 6 6-6" /></svg>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="start" sideOffset={6} class="z-50 min-w-[140px] rounded-xl border border-border-subtle bg-surface-card p-1 shadow-lg">
            <DropdownMenu.Item
              textValue="Scale"
              onSelect={() => {
                transformMode = 'scale';
                setTool('transform');
              }}
              class={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold outline-none hover:bg-canvas-paper ${tool === 'transform' && transformMode === 'scale' ? 'text-brand-crimson' : 'text-ink-primary'}`}
            >
              Scale
              {#if tool === 'transform' && transformMode === 'scale'}
                <span aria-hidden="true">✓</span>
              {/if}
            </DropdownMenu.Item>
            <DropdownMenu.Item
              textValue="Warp"
              onSelect={() => {
                transformMode = 'warp';
                setTool('transform');
              }}
              class={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold outline-none hover:bg-canvas-paper ${tool === 'transform' && transformMode === 'warp' ? 'text-brand-crimson' : 'text-ink-primary'}`}
            >
              Warp
              {#if tool === 'transform' && transformMode === 'warp'}
                <span aria-hidden="true">✓</span>
              {/if}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <div role="group" aria-label="Draw shapes" class="ml-0.5 flex flex-wrap items-center gap-1.5 border-l border-border-subtle pl-2">
        {#each drawingTools as option (option.id)}
          <Button.Root type="button" aria-pressed={tool === option.id} title={option.activeLabel} onclick={() => setTool(option.id)} class={`${toolButton} ${tool === option.id ? activeTool : inactiveTool}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d={option.icon} /></svg>
            {option.label}
          </Button.Root>
        {/each}
      </div>
      <div role="group" aria-label="Add markers" class="ml-0.5 flex flex-wrap items-center gap-1.5 border-l border-border-subtle pl-2">
        {#each markerTools as option (option.id)}
          <Button.Root type="button" aria-pressed={tool === option.id} title={option.activeLabel} onclick={() => setTool(option.id)} class={`${toolButton} ${tool === option.id ? activeTool : inactiveTool}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d={option.icon} /></svg>
            {option.label}
          </Button.Root>
        {/each}
      </div>
      <div role="group" aria-label="Edit history" class="ml-0.5 flex shrink-0 items-center gap-1.5 border-l border-border-subtle pl-2">
        <Button.Root
          type="button"
          onclick={() => {
            selection = null;
            pendingShape = null;
            if (!stagedPerimeterPath) stagedPerimeterPath = data.perimeterPath;
            editingBoundaries = true;
            addingBoundary = false;
            setTool('select');
          }}
          class={`${toolButton} ${inactiveTool}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d="M4 6a2 2 0 0 1 2-2h2m8 0h2a2 2 0 0 1 2 2v2m0 8v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 4v16M4 12h16" /></svg>
          Edit boundaries
        </Button.Root>
        <Button.Root type="button" aria-label="Undo" title="Undo" disabled={!undoStack.length} onclick={undo} class={`${toolButton} ${inactiveTool} size-9 justify-center p-0`}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4"><path d="m9 5-5 5 5 5m-5-5h10a5 5 0 0 1 0 10h-2" /></svg>
        </Button.Root>
        <Button.Root type="button" aria-label="Redo" title="Redo" disabled={!redoStack.length} onclick={redo} class={`${toolButton} ${inactiveTool} size-9 justify-center p-0`}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="size-4"><path d="m15 5 5 5-5 5m5-5H10a5 5 0 0 0 0 10h2" /></svg>
        </Button.Root>
      </div>
      {/if}
    </div>

  <form id="universal-save-form" method="POST" action="?/saveAll" use:enhance={() => {
    saving = true;
    saveError = '';
    return async ({ update, result }) => {
      try {
        if (result.type === 'error') {
          saveError = 'Could not confirm the save. Your edits are still here. Try saving again.';
          return;
        }
        await refreshMap(update);
      } finally {
        saving = false;
      }
      if (result.type === 'success') {
        buildingEdits = {};
        parkEdits = {};
        gateEdits = {};
        deletedBuildingIds = [];
        deletedParkIds = [];
        deletedGateIds = [];
        newEntrances = [];
        nextEntranceId = -1;
        stagedLabels = [...data.labels];
        resetPaths();
        const sel = selection;
        if (sel?.type === 'building') {
          const b = data.buildings.find((item) => item.id === sel.id);
          if (b) {
            stagedName = b.name;
            stagedShortLabel = b.shortLabel;
            stagedInteractive = b.interactive !== false;
            stagedFloors = b.floors ? String(b.floors) : '';
            stagedSummary = b.summary;
            stagedPath = b.svgPath;
            stagedX = b.center.x;
            stagedY = b.center.y;
          }
        }
      }
    };
  }} class="hidden">
    <input type="hidden" name="campusId" value={data.campus.id} />
    <input type="hidden" name="payloadJson" value={universalPayload} />
  </form>

  {#if (saveError || form?.error) && !locationOpen && !collegesOpen}
    <p role="alert" class="shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2 text-sm text-brand-crimson">
      {saveError || form?.error}
    </p>
  {/if}

  <div class="relative min-h-[600px] flex-1 overflow-hidden rounded-xl border border-border-subtle bg-surface-subtle lg:min-h-0">
    <div class="pointer-events-none absolute inset-x-3 top-3 bottom-3 z-20 flex flex-col gap-2.5 sm:right-auto sm:w-[360px] lg:w-[400px]">
      <div class="pointer-events-auto shrink-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-md transition-colors focus-within:border-brand-crimson">
        <div class="relative flex items-center">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="pointer-events-none absolute left-4 h-4 w-4 text-ink-muted"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
          <input type="search" bind:value={directoryQuery} disabled={Boolean(pendingShape)} aria-label={searchLabel} placeholder={searchLabel + '…'}
            onfocus={() => { if (selection) searchFromInspector = true; }}
            oninput={() => { if (selection) searchFromInspector = true; }}
            onkeydown={(event) => { if (event.key === 'Escape') searchFromInspector = false; }}
            class="w-full bg-transparent py-3.5 pr-4 pl-11 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-60" />
        </div>
        {#if directoryQuery.trim() && (!selection || searchFromInspector)}
          <div aria-label="Matching map features" class="geary-popover max-h-40 overflow-y-auto border-t border-border-subtle p-1">
            {#each filteredFeatures as row (row.key)}
              {@render featureButton(row)}
            {:else}
              <p class="px-3 py-2 text-sm text-ink-secondary">No matching map features.</p>
            {/each}
          </div>
        {/if}
      </div>
      {#if pendingShape || selection}
      <aside aria-label="Map editor details" class={[
        'pointer-events-auto min-h-0 max-h-[42vh] flex flex-col overflow-hidden rounded-2xl shadow-md [scrollbar-width:thin] lg:max-h-full',
        pendingShape ? 'geary-popover border border-border-subtle bg-surface-card' : '',
      ]}>
      {#if pendingShape}
        {@const shape = pendingShape}
        {@const heading = shape.kind === 'gate' ? 'New Gate' : shape.kind === 'building-entrance' ? 'New Building Entrance' : createTarget === 'park' ? 'New Park / Green' : 'New Building'}
        {@const formId = shape.kind !== 'closed' ? 'pending-gate-form' : createTarget === 'building' ? 'pending-building-form' : 'pending-park-form'}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape discards the focused pending shape form) -->
        <section aria-label={heading} class="flex min-h-0 flex-1 flex-col" onkeydown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); discardPendingShape(); } }}>
          <div class="flex shrink-0 items-center justify-between border-b border-border-subtle px-4 py-3">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-brand-crimson">
              {heading}
            </h2>
            <Button.Root
              type="button"
              onclick={discardPendingShape}
              class="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
            >
              Discard
            </Button.Root>
          </div>

          <div class="min-h-0 flex-1 overflow-y-auto p-4 [scrollbar-width:thin]">
          {#if shape.kind !== 'closed'}
            <form id={formId} method="POST" action="?/saveGate" class="grid grid-cols-2 gap-3" use:enhance={handlePendingSubmit} onsubmit={(event) => {
              if (pendingShape?.kind !== 'building-entrance') return;
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const name = String(fields.get('name') ?? '').trim();
              const x = Number(fields.get('x'));
              const y = Number(fields.get('y'));
              if (!name || !Number.isFinite(x) || !Number.isFinite(y)) return;
              const index = visibleGates.length;
              newEntrances = [...newEntrances, { id: nextEntranceId--, name, x, y, kind: 'building-entrance' }];
              discardPendingShape();
              selection = { type: 'gate', index };
              stagedName = name;
              stagedX = x;
              stagedY = y;
              stagedPath = '';
              clearHistory();
            }}>
              <input type="hidden" name="campusId" value={data.campus.id} />
              <input type="hidden" name="kind" value={shape.kind} />
              <label class="col-span-2 block text-sm">
                <span class="font-medium text-ink-primary">{shape.kind === 'gate' ? 'Gate Name' : 'Entrance Name'}</span>
                <input name="name" bind:value={newName} required placeholder={shape.kind === 'gate' ? 'e.g. Gate 5' : 'e.g. Main Entrance'} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
              </label>
              <label class="block text-sm">
                <span class="font-medium text-ink-primary">X</span>
                <input name="x" type="number" step="0.1" value={shape.x} required oninput={(event) => { const n = Number(event.currentTarget.value); if (pendingShape && Number.isFinite(n)) pendingShape = { ...pendingShape, x: n }; }} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
              </label>
              <label class="block text-sm">
                <span class="font-medium text-ink-primary">Y</span>
                <input name="y" type="number" step="0.1" value={shape.y} required oninput={(event) => { const n = Number(event.currentTarget.value); if (pendingShape && Number.isFinite(n)) pendingShape = { ...pendingShape, y: n }; }} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
              </label>
            </form>
          {:else}
            <div class="mb-3 flex gap-2" role="group" aria-label="Map shape type">
              <Button.Root
                type="button"
                aria-pressed={createTarget === 'building'}
                onclick={() => { if (createTarget !== 'building') { createTarget = 'building'; resetPendingDraft(); } }}
                class={`flex-1 cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                  createTarget === 'building'
                    ? 'bg-brand-crimson-wash text-brand-crimson ring-1 ring-brand-crimson'
                    : 'border border-border-subtle text-ink-secondary hover:bg-surface-subtle'
                }`}
              >
                Building
              </Button.Root>
              <Button.Root
                type="button"
                aria-pressed={createTarget === 'park'}
                onclick={() => { if (createTarget !== 'park') { createTarget = 'park'; resetPendingDraft(); } }}
                class={`flex-1 cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                  createTarget === 'park'
                    ? 'bg-brand-crimson-wash text-brand-crimson ring-1 ring-brand-crimson'
                    : 'border border-border-subtle text-ink-secondary hover:bg-surface-subtle'
                }`}
              >
                Park / Green
              </Button.Root>
            </div>

            {#if createTarget === 'building'}
              <form id={formId} method="POST" action="?/createBuilding" class="grid grid-cols-2 gap-3" use:enhance={handlePendingSubmit}>
                <input type="hidden" name="campusId" value={data.campus.id} />
                <input type="hidden" name="svgPath" value={shape.svgPath} />
                <input type="hidden" name="centerX" value={shape.x} />
                <input type="hidden" name="centerY" value={shape.y} />
                <label class="col-span-2 block text-sm">
                  <span class="font-medium text-ink-primary">Building Name</span>
                  <input name="name" bind:value={newName} required placeholder="e.g. Innovation Hub" class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
                </label>
                <label class="block text-sm">
                  <span class="font-medium text-ink-primary">Short Label</span>
                  <input name="shortLabel" bind:value={newShortLabel} required placeholder="e.g. IH" class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
                </label>
                <label class="block text-sm">
                  <span class="font-medium text-ink-primary">Slug ID (optional)</span>
                  <input name="id" bind:value={newId} placeholder="auto-from-name" class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
                </label>
                <label class="block text-sm">
                  <span class="font-medium text-ink-primary">Floors</span>
                  <input name="floors" type="number" min="1" bind:value={newFloors} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
                </label>
                <label class="flex items-center gap-2 pt-5 text-sm text-ink-primary">
                  <input type="checkbox" name="interactive" bind:checked={newInteractive} class="h-4 w-4 accent-brand-crimson" />
                  Interactive
                </label>
                <label class="col-span-2 block text-sm">
                  <span class="font-medium text-ink-primary">Summary (optional)</span>
                  <textarea name="summary" rows={2} bind:value={newSummary} class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm"></textarea>
                </label>
              </form>
            {:else}
              <form id={formId} method="POST" action="?/savePark" class="grid grid-cols-1 gap-3" use:enhance={handlePendingSubmit}>
                <input type="hidden" name="campusId" value={data.campus.id} />
                <input type="hidden" name="svgPath" value={shape.svgPath} />
                <input type="hidden" name="centerX" value={shape.x} />
                <input type="hidden" name="centerY" value={shape.y} />
                <label class="block text-sm">
                  <span class="font-medium text-ink-primary">Park / Area Name</span>
                  <input name="name" bind:value={newName} required placeholder="e.g. Bamboo Grove" class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
                </label>
              </form>
            {/if}
          {/if}
          </div>

          <div class="shrink-0 border-t border-border-subtle px-4 py-3">
            <Button.Root type="submit" form={formId} class="w-full cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-brand-crimson">
              {shape.kind === 'gate' ? 'Create gate' : shape.kind === 'building-entrance' ? 'Create building entrance' : createTarget === 'building' ? 'Create building' : 'Create park'}
            </Button.Root>
          </div>
        </section>
      {:else if selection?.type === 'building' && selectedBuilding}
        {@const building = selectedBuilding}
        {@const locations = groupLocationsByFloor(building.locations).floorGroups.flatMap((group) => group.locations)}
        <section class="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-card">
          <div class="min-h-0 shrink overflow-y-auto overscroll-contain border-b border-border-subtle">

            <div class="flex items-start justify-between gap-2 px-4 pt-3.5 pb-3">
              <div class="min-w-0 flex-1">
                <h2 class="font-heading text-lg font-bold leading-snug text-ink-primary lg:text-xl">
                  {#if editingDetail === 'name'}
                    <input aria-label="Building name" bind:value={stagedName} required
                      {@attach (node: HTMLInputElement) => node.focus()}
                      onblur={() => { if (editingDetail === 'name') editingDetail = null; }}
                      onkeydown={(event) => detailEditKeys(event)}
                      class="-mx-1 w-[calc(100%+0.5rem)] rounded-md border border-border-strong bg-canvas-paper px-1 font-heading text-lg font-bold leading-snug text-ink-primary lg:text-xl" />
                  {:else}
                    <Button.Root type="button" title="Edit building name" onclick={() => startDetailEdit('name')} class="{inlineEditTrigger} break-words">
                      {stagedName.trim() || building.name}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class={inlinePencil}><path d={pencilPath} /></svg>
                    </Button.Root>
                  {/if}
                </h2>
                <p class="mt-0.5 text-xs text-ink-secondary">{building.locations.length} {building.locations.length === 1 ? 'location' : 'locations'}</p>
                <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary">
                  {#if editingDetail === 'shortLabel'}
                    <input aria-label="Short label" bind:value={stagedShortLabel} required
                      {@attach (node: HTMLInputElement) => node.focus()}
                      onblur={() => { if (editingDetail === 'shortLabel') editingDetail = null; }}
                      onkeydown={(event) => detailEditKeys(event)}
                      class="w-24 rounded-md border border-border-strong bg-canvas-paper px-1.5 py-0.5 text-xs" />
                  {:else}
                    <Button.Root type="button" aria-label="Short label" title="Edit short label" onclick={() => startDetailEdit('shortLabel')} class="{inlineEditTrigger} font-medium">
                      {stagedShortLabel.trim() || 'Add short label'}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class={inlinePencil}><path d={pencilPath} /></svg>
                    </Button.Root>
                  {/if}
                  <span aria-hidden="true">·</span>
                  {#if editingDetail === 'floors'}
                    <input aria-label="Floors" type="number" min="1" value={stagedFloors} oninput={(event) => (stagedFloors = event.currentTarget.value)}
                      {@attach (node: HTMLInputElement) => node.focus()}
                      onblur={() => { if (editingDetail === 'floors') editingDetail = null; }}
                      onkeydown={(event) => detailEditKeys(event)}
                      class="w-16 rounded-md border border-border-strong bg-canvas-paper px-1.5 py-0.5 text-xs" />
                  {:else}
                    <Button.Root type="button" aria-label="Floors" title="Edit floors" onclick={() => startDetailEdit('floors')} class={inlineEditTrigger}>
                      {stagedFloors.trim() ? stagedFloors.trim() + (stagedFloors.trim() === '1' ? ' floor' : ' floors') : 'Add floors'}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class={inlinePencil}><path d={pencilPath} /></svg>
                    </Button.Root>
                  {/if}
                </div>
                {#if editingDetail === 'summary'}
                  <textarea aria-label="Summary (optional)" rows={2} bind:value={stagedSummary}
                    {@attach (node: HTMLTextAreaElement) => node.focus()}
                    onblur={() => { if (editingDetail === 'summary') editingDetail = null; }}
                    onkeydown={(event) => detailEditKeys(event, true)}
                    class="mt-1 -mx-1 block w-[calc(100%+0.5rem)] rounded-md border border-border-strong bg-canvas-paper px-1 py-0.5 text-xs leading-relaxed"></textarea>
                {:else}
                  {@const summary = stagedSummary.trim()}
                  {@const showSummary = summary !== '' && summary !== (stagedName.trim() || building.name)}
                  <Button.Root type="button" title="Edit summary" onclick={() => startDetailEdit('summary')}
                    class="{inlineEditTrigger} mt-1 text-xs leading-relaxed {showSummary ? 'text-ink-secondary' : 'text-ink-muted italic'}">
                    {showSummary ? summary : 'Add description…'}
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class={inlinePencil}><path d={pencilPath} /></svg>
                  </Button.Root>
                {/if}
                <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {#if building.colleges?.length}
                    <ul aria-label="Colleges in this building" class="flex flex-wrap gap-1.5">
                      {#each building.colleges as college (college.id)}
                        <li title={college.name} class="rounded-full border border-brand-crimson/20 bg-brand-crimson-wash text-xs font-semibold tracking-wide text-brand-crimson">
                          <Button.Root type="button" aria-label="Edit colleges ({college.name})" aria-haspopup="dialog" onclick={(event) => openCollegeEditor(college, event.currentTarget)} class="cursor-pointer rounded-full px-2.5 py-0.5 focus-visible:outline-2 focus-visible:outline-brand-crimson">
                            {getCollegeShortLabel(college)}
                          </Button.Root>
                        </li>
                      {/each}
                    </ul>
                  {/if}
                  <Button.Root type="button" aria-label="Add college" title="Add college" aria-haspopup="dialog" onclick={(event) => openCollegeEditor(undefined, event.currentTarget)}
                    class="inline-flex size-6 cursor-pointer items-center justify-center rounded-full border border-dashed border-border-strong text-ink-secondary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="size-3.5" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  </Button.Root>
                </div>
                <label class="mt-2 flex items-center gap-2 text-xs text-ink-secondary">
                  <input type="checkbox" name="interactive" bind:checked={stagedInteractive} class="size-4 accent-brand-crimson" />
                  Interactive on public map
                </label>
              </div>
              <div class="flex shrink-0 items-center gap-1">
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger type="button" aria-label="More building actions" class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-4"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content align="end" sideOffset={5} class="geary-popover z-50 rounded-xl border border-border-subtle bg-surface-card p-1 shadow-lg">
                      <DropdownMenu.Item class="cursor-pointer rounded-lg px-3 py-2 text-sm text-brand-crimson data-highlighted:bg-brand-crimson-wash"
                        onSelect={() => {
                          if (!window.confirm('Delete “' + (stagedName.trim() || building.name) + '”?')) return;
                          deletedBuildingIds = [...deletedBuildingIds, building.id];
                          selection = null;
                        }}>Delete building</DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
                <Button.Root type="button" aria-label="Back to features" title="Back to features"
                  class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-border-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
                  onclick={() => { commitActiveEditsToMap(); selection = null; }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </Button.Root>
              </div>
            </div>
          </div>
          <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3 sm:p-4">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold">Locations</h3>
              <Button.Root type="button" aria-label="Add location" title="Add location" bind:ref={addLocationButton} onclick={(event) => openLocationEditor(undefined, event.currentTarget)}
                class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-border-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="h-4 w-4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              </Button.Root>
            </div>
            {#if locations.length}
              <ul class="space-y-2">
                {#each locations as loc (loc.id)}
                  {@const floorLabel = loc.floor?.trim()}
                  <li class="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-canvas-paper p-3">
                    <div class="min-w-0 break-words">
                      <p class="text-sm font-semibold text-ink-primary">{loc.name}</p>
                      <p class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-ink-secondary">
                        <span class="inline-flex items-center gap-1">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-3.5 shrink-0" aria-hidden="true"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" /><circle cx="7.5" cy="7.5" r=".5" fill="currentColor" /></svg>
                          {getLocationType(loc)}
                        </span>
                        {#if floorLabel}
                          <span class="inline-flex items-center gap-1">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-3.5 shrink-0" aria-hidden="true"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" /><path d="m22 12.18-9.17 4.16a2 2 0 0 1-1.66 0L2 12.18" /><path d="m22 17.18-9.17 4.16a2 2 0 0 1-1.66 0L2 17.18" /></svg>
                            {floorLabel}
                          </span>
                        {/if}
                      </p>
                    </div>
                    <div class="flex shrink-0 items-center gap-2">
                      <Button.Root type="button" aria-label={`Edit ${loc.name}`} class="cursor-pointer rounded-md px-1 py-2 text-xs font-semibold text-ink-secondary hover:text-brand-crimson" onclick={(event) => openLocationEditor(loc, event.currentTarget)}>Edit</Button.Root>
                      <form method="POST" action="?/deleteLocation" use:enhance={({ cancel }) => {
                        if (!window.confirm(`Delete “${loc.name}”?`)) return cancel();
                        return async ({ update }) => refreshBuildingContents(update);
                      }}>
                        <input type="hidden" name="buildingId" value={building.id} />
                        <input type="hidden" name="locationId" value={loc.id} />
                        <Button.Root type="submit" aria-label={`Delete ${loc.name}`} class="cursor-pointer rounded-md px-1 py-2 text-xs font-medium text-brand-crimson hover:underline">Delete</Button.Root>
                      </form>
                    </div>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="text-sm text-ink-secondary">No locations yet.</p>
            {/if}
          </div>
        </section>

        <Dialog.Root open={locationOpen} onOpenChange={(open) => { if (!locationSaving) locationOpen = open; }}>
          <Dialog.Portal>
            <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
            <Dialog.Content aria-describedby={undefined} class="geary-popover fixed left-1/2 top-1/2 z-50 max-h-[85dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xl sm:p-5"
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                (locationTrigger?.isConnected ? locationTrigger : addLocationButton)?.focus({ preventScroll: true });
              }}>
              <Dialog.Title class="mb-4 font-heading text-lg font-bold">{locId ? 'Edit location' : 'Add location'}</Dialog.Title>
              <form method="POST" action="?/saveLocation" class="grid gap-3" use:enhance={() => {
                locationError = '';
                locationSaving = true;
                return async ({ update, result }) => {
                  await refreshBuildingContents(update);
                  locationSaving = false;
                  if (result.type === 'success') locationOpen = false;
                  else if (result.type === 'failure') locationError = String(result.data?.error ?? 'Could not save this location.');
                };
              }}>
                <input type="hidden" name="buildingId" value={building.id} />
                <input type="hidden" name="locationId" value={locId} />
                {#if locationError}<p role="alert" class="rounded-lg bg-brand-crimson-wash p-2 text-sm text-brand-crimson">{locationError}</p>{/if}
                <label class="grid gap-1 text-sm">Location name
                  <input name="name" bind:value={locName} required class={inspectorField} />
                </label>
                <div class="grid grid-cols-2 gap-3">
                  <label class="grid min-w-0 gap-1 text-sm">Floor
                    <input name="floor" bind:value={locFloor} placeholder="e.g. 2nd Floor" class={inspectorField} />
                  </label>
                  <label class="grid min-w-0 gap-1 text-sm">Category
                    <AdminSelect name="category" label="Category" bind:value={locCategory} class={inspectorField} options={data.categoryLabels} />
                  </label>
                </div>
                <label class="grid gap-1 text-sm">Keywords (optional)
                  <input name="keywords" bind:value={locKeywords} placeholder="Comma-separated" class={inspectorField} />
                </label>
                <label class="grid gap-1 text-sm">Notes (optional)
                  <textarea name="notes" bind:value={locNotes} rows={2} class={inspectorField}></textarea>
                </label>
                <div class="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
                  <Dialog.Close type="button" disabled={locationSaving} class={inspectorButton}>Cancel</Dialog.Close>
                  <Button.Root type="submit" disabled={locationSaving} class="min-h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{locationSaving ? 'Saving…' : 'Save location'}</Button.Root>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Dialog.Root open={collegesOpen} onOpenChange={(open) => (collegesOpen = open)}>
          <Dialog.Portal>
            <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
            <Dialog.Content aria-describedby={undefined} class="geary-popover fixed left-1/2 top-1/2 z-50 max-h-[85dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xl sm:p-5"
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                if (collegeTrigger?.isConnected) collegeTrigger.focus({ preventScroll: true });
              }}>
              <div class="mb-4 flex items-start justify-between gap-2">
                <Dialog.Title class="font-heading text-lg font-bold">{collegeMode === 'list' ? 'Colleges' : collegeMode === 'edit' ? 'Edit college' : 'Add college'}</Dialog.Title>
                <Dialog.Close type="button" aria-label="Close" title="Close"
                  class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-border-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M18 6 6 18M6 6l12 12" /></svg>
                </Dialog.Close>
              </div>
              {#if form?.error}<p role="alert" class="mb-3 rounded-lg bg-brand-crimson-wash p-2 text-sm text-brand-crimson">{form.error}</p>{/if}
              {#if collegeMode === 'list'}
                {#if building.colleges?.length}
                  <ul class="divide-y divide-border-subtle">
                    {#each building.colleges as col (col.id)}
                      <li>
                        <Button.Root type="button" onclick={() => selectCollege(col)} class="flex min-h-10 w-full cursor-pointer items-center rounded-lg px-2 py-2 text-left text-sm hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson">{col.name}</Button.Root>
                      </li>
                    {/each}
                  </ul>
                {:else}
                  <p class="text-sm text-ink-secondary">No colleges yet.</p>
                {/if}
              {:else}
              <form method="POST" action="?/saveCollege" use:enhance={() => async ({ update, result }) => {
                await refreshBuildingContents(update);
                if (result.type === 'success') {
                  resetCollege();
                  collegesOpen = false;
                }
              }} class="grid gap-3">
                <input type="hidden" name="buildingId" value={building.id} />
                <input type="hidden" name="collegeId" value={colId} />
                <input type="hidden" name="name" value={colAbbr.trim() ? `${colName.trim()} (${colAbbr.trim()})` : colName.trim()} />
                <label class="grid gap-1 text-sm">College name
                  <input bind:value={colName} required class={inspectorField} {@attach (node: HTMLInputElement) => node.focus()} />
                </label>
                <label class="grid gap-1 text-sm">Abbreviation (optional)
                  <input bind:value={colAbbr} placeholder="e.g. CLaw" class={inspectorField} />
                </label>
                <label class="grid gap-1 text-sm">Keywords (comma-separated)
                  <input name="keywords" bind:value={colKeywords} class={inspectorField} />
                </label>
                <div class="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-3">
                  {#if collegeMode === 'edit'}
                    <Button.Root type="submit" formaction="?/deleteCollege" formnovalidate aria-label={`Delete ${colName}`} class="mr-auto cursor-pointer rounded-md px-1 py-2 text-xs font-medium text-brand-crimson hover:underline"
                      onclick={(event) => { if (!window.confirm(`Delete “${colName}”?`)) event.preventDefault(); }}>Delete</Button.Root>
                  {/if}
                  <Dialog.Close type="button" class={inspectorButton}>Cancel</Dialog.Close>
                  <Button.Root type="submit" class="min-h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white">{collegeMode === 'edit' ? 'Save college' : 'Add college'}</Button.Root>
                </div>
              </form>
              {/if}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      {:else if selection?.type === 'label' && selectedLabel}
        {@const label = selectedLabel}
        <section class="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-card">
          {@render inspectorHeader(stagedName.trim() || label.name, 'Label', () => {
            stagedLabels = stagedLabels.filter((item) => item.id !== label.id);
            editingDetail = null;
          }, 'labels', undefined, true)}
        </section>
      {:else if selection?.type === 'park' && selectedPark}
        {@const park = selectedPark}
        <section class="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-card">
          {@render inspectorHeader(stagedName.trim() || park.name, 'Park', park.id ? () => {
            deletedParkIds = [...deletedParkIds, park.id!];
          } : undefined, 'parks', undefined, true)}
        </section>
      {:else if selection?.type === 'gate' && selectedGate}
        {@const marker = selectedGate}
        {@const entrance = marker.kind === 'building-entrance'}
        <section class="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-card">
          {@render inspectorHeader(stagedName.trim() || marker.name, entrance ? 'Building Entrance' : 'Gate', marker.id ? () => {
            const id = marker.id!;
            if (id < 0) {
              newEntrances = newEntrances.filter((entry) => entry.id !== id);
              const { [id]: _removed, ...remaining } = gateEdits;
              gateEdits = remaining;
            } else {
              deletedGateIds = [...deletedGateIds, id];
            }
          } : undefined, entrance ? 'entrances' : 'gates', undefined, true)}
        </section>
      {:else if selection?.type === 'path'}
        {@const pathIdx = selection.index}
        {@const pathGroup = selection.group}
        {@const isRiver = pathGroup === 'river'}
        <section class="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-card">
          {@render inspectorHeader(pathName(pathGroup, pathIdx), isRiver ? 'River' : 'Walkway', () => {
            stagedPaths[pathGroup].splice(pathIdx, 1);
          }, isRiver ? 'rivers' : 'walkways')}
        </section>
      {/if}
      </aside>
      {:else}
        <aside aria-label="Map editor details" class="pointer-events-auto flex min-h-0 max-h-[42vh] flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-md lg:max-h-[min(28rem,100%)]">
          <div class="px-3 py-2.5">
            <p class="font-heading text-sm font-bold text-ink-primary lg:text-base">{data.campus.name}</p>
            <p class="mt-0.5 text-xs text-ink-secondary">
              Select any building on the map to see the locations inside.
            </p>
          </div>
        </aside>
      {/if}
    </div>

    <section class="absolute inset-0 flex min-h-0 flex-col overflow-hidden" aria-label="Campus map canvas">
      <div class="pointer-events-none absolute right-3 bottom-3 z-20 flex items-center gap-1.5">
        <Button.Root type="button" onclick={viewport.zoomIn} class="pointer-events-auto cursor-pointer rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-crimson">+</Button.Root>
        <Button.Root type="button" onclick={viewport.zoomOut} class="pointer-events-auto cursor-pointer rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-crimson">−</Button.Root>
        <Button.Root type="button" onclick={viewport.resetView} class="pointer-events-auto cursor-pointer rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-crimson">Reset</Button.Root>
      </div>

      {#if (tool === 'polygon' || drawingLine) && polyPoints.length > 0}
        <div class="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border-subtle bg-surface-card px-3.5 py-1.5 shadow-md">
          <span class="text-xs text-ink-secondary">{polyPoints.length} points</span>
          <Button.Root type="button" onclick={finishPolyOrPath} class="cursor-pointer rounded-full bg-brand-crimson-solid px-3 py-1 text-xs font-semibold text-white">
            Finish
          </Button.Root>
          <Button.Root type="button" onclick={() => setTool('select')} class="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink-primary">
            Cancel
          </Button.Root>
        </div>
      {/if}

      <svg
        bind:this={viewport.svgEl}
        role="application"
        aria-label="Interactive campus map editor"
        viewBox={formatViewBox(viewport.viewBox)}
        class={`h-full w-full touch-none select-none ${isSelectOrTransform ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
        onclickcapture={placeLabel}
        onpointerdown={handleCanvasPointerDown}
        onpointermove={handleCanvasPointerMove}
        onpointerup={handleCanvasPointerUp}
        onpointercancel={(e) => {
          if (dragSnapshot?.labelTransform) applySnapshot(dragSnapshot);
          dragSnapshot = null;
          dragKind = null;
          viewport.handlePointerEnd(e);
        }}
      >
        <path
          d={stagedPerimeterPath || data.perimeterPath}
          fill="var(--color-canvas-paper)"
          stroke={editingBoundaries ? 'var(--color-brand-crimson)' : 'var(--color-border-strong)'}
          stroke-width={editingBoundaries ? '3' : '2.5'}
          stroke-dasharray={editingBoundaries ? '6 4' : undefined}
        />

        <g class={editingBoundaries ? 'pointer-events-none opacity-30' : ''}>

        <g fill="none" stroke="#38bdf8" stroke-opacity="0.32" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">
          {@render editableLines('river')}
        </g>

        <g fill="none" stroke="var(--color-border-strong)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.55">
          {@render editableLines('main')}
          {#if data.showCampus2}
            {@render editableLines('campus2')}
          {/if}
        </g>

        {#each visibleParks as park, idx (park.id ?? park.name)}
          {@const active = selection?.type === 'park' && selection.index === idx}
          <path
            d={active ? stagedPath : park.svgPath}
            role="button"
            tabindex="-1"
            aria-label={`Select park ${park.name}`}
            fill="var(--color-brand-gold)"
            fill-opacity={active ? '0.35' : '0.18'}
            stroke={active ? 'var(--color-brand-crimson)' : 'var(--color-brand-gold)'}
            stroke-width={active ? '2.5' : '1.4'}
            class={tool === 'select' ? `${active ? 'cursor-move' : 'cursor-pointer'} transition-colors hover:stroke-brand-crimson` : ''}
            onpointerdown={(e) => {
              if (tool === 'select' && active) {
                beginMoveActiveShape(e);
              }
            }}
            onclick={(e) => {
              if (tool === 'select') {
                e.stopPropagation();
                selectPark(idx);
              }
            }}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') selectPark(idx);
            }}
          />
        {/each}

        {#each visibleBuildings as b (b.id)}
          {@const active = selection?.type === 'building' && selection.id === b.id}
          {@const bx = active ? stagedX : b.center.x}
          {@const by = active ? stagedY : b.center.y}
          <g
            role="button"
            tabindex="-1"
            aria-label={`Select building ${b.name}`}
            class={isSelectOrTransform ? `group ${active ? 'cursor-move' : 'cursor-pointer'}` : ''}
            onpointerdown={(e) => {
              if (isSelectOrTransform && active) {
                beginMoveActiveShape(e);
              }
            }}
            onclick={(e) => {
              if (isSelectOrTransform) {
                e.stopPropagation();
                selectBuilding(b.id);
              }
            }}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') selectBuilding(b.id);
            }}
          >
            <path
              d={active ? stagedPath : b.svgPath}
              fill={active ? 'var(--color-brand-crimson-wash)' : 'var(--color-surface-card)'}
              stroke={active ? 'var(--color-brand-crimson)' : 'var(--color-border-strong)'}
              stroke-width={active ? '2.5' : '1.5'}
              stroke-linejoin="round"
              class={isSelectOrTransform ? 'transition-colors group-hover:fill-brand-crimson-wash group-hover:stroke-brand-crimson' : ''}
            />
            <text
              x={bx}
              y={by}
              text-anchor="middle"
              dominant-baseline="central"
              font-size="11"
              font-weight="700"
              fill={active ? 'var(--color-brand-crimson)' : 'var(--color-ink-primary)'}
              class="pointer-events-none select-none"
            >
              {active ? stagedShortLabel : b.shortLabel}
            </text>
          </g>
        {/each}

        {#each visibleGates as gate, idx (gate.id ?? gate.name)}
          {@const active = selection?.type === 'gate' && selection.index === idx}
          {@const gx = active ? stagedX : gate.x}
          {@const gy = active ? stagedY : gate.y}
          <g
            role="button"
            tabindex="-1"
            aria-label={`Select ${gate.kind === 'building-entrance' ? 'building entrance' : 'gate'} ${gate.name}`}
            class={tool === 'select' ? `group ${active ? 'cursor-move' : 'cursor-pointer'}` : ''}
            onpointerdown={(e) => {
              if (tool === 'select' && active) {
                e.stopPropagation();
                dragKind = 'center';
                dragSnapshot = geometrySnapshot();
              }
            }}
            onclick={(e) => {
              if (tool === 'select') {
                e.stopPropagation();
                selectGate(idx);
              }
            }}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') selectGate(idx);
            }}
          >
            <circle
              cx={gx}
              cy={gy}
              r={gate.kind === 'building-entrance' ? (active ? 6 : 4) : (active ? 8 : 6)}
              fill={active ? 'var(--color-brand-crimson)' : gate.kind === 'building-entrance' ? '#2563eb' : 'var(--color-brand-gold)'}
              stroke="#fff"
              stroke-width="2"
              class={tool === 'select' ? 'transition-colors group-hover:fill-brand-crimson' : ''}
            />
            {#if gate.kind !== 'building-entrance'}
              <text x={gx} y={gy - 12} text-anchor="middle" font-size="10" font-weight="600" fill="var(--color-ink-primary)" class="pointer-events-none">
                {active ? stagedName : gate.name}
              </text>
            {/if}
          </g>
        {/each}

        {#each currentLabels as label, index (label.id)}
          {#each label.placements as point, placement}
            {#if !point.campus2 || data.showCampus2}
              <g
                role="button"
                tabindex={tool === 'select' ? 0 : -1}
                aria-label={`Select label ${label.name}`}
                transform={`translate(${point.x}, ${point.y}) rotate(${point.rotation}) scale(${point.scale ?? 1})`}
                class={tool === 'select' ? 'group cursor-pointer' : ''}
                onclick={(event) => {
                  if (tool !== 'select') return;
                  event.stopPropagation();
                  selectLabel(index, placement);
                }}
                onkeydown={(event) => {
                  if (tool !== 'select' || !['Enter', ' '].includes(event.key)) return;
                  event.preventDefault();
                  selectLabel(index, placement);
                }}
              >
                <text
                  data-active-label={selection?.type === 'label' && selection.index === index && selection.placement === placement ? '' : undefined}
                  text-anchor={label.style === 'highway' ? 'start' : 'middle'}
                  dominant-baseline={label.style === 'highway' ? 'auto' : 'central'}
                  font-size={label.style === 'highway' ? 10.5 : 8}
                  font-weight="600"
                  fill={selectedLabel?.id === label.id ? 'var(--color-brand-crimson)' : 'var(--color-ink-secondary)'}
                  stroke="var(--color-canvas-paper)"
                  stroke-width="3"
                  style="paint-order: stroke"
                  class="group-hover:fill-brand-crimson group-focus-visible:fill-brand-crimson"
                >{label.name}</text>
              </g>
            {/if}
          {/each}
        {/each}

        {#if selectedLabel && labelBounds && tool === 'select'}
          {@const { x, y, width, height, unit } = labelBounds}
          {@const left = x * labelScale - 5 * unit}
          {@const top = y * labelScale - 5 * unit}
          {@const right = (x + width) * labelScale + 5 * unit}
          {@const bottom = (y + height) * labelScale + 5 * unit}
          {@const mid = (left + right) / 2}
          <g transform={`translate(${stagedX}, ${stagedY}) rotate(${labelRotation})`}
            stroke="var(--color-brand-crimson)" stroke-width={unit} fill="white">
            <rect x={left} y={top} width={right - left} height={bottom - top}
              fill="none" stroke-dasharray={`${4 * unit} ${3 * unit}`} class="pointer-events-none" />
            <line x1={mid} y1={top} x2={mid} y2={top - 22 * unit} class="pointer-events-none" />
            <circle role="presentation" cx={mid} cy={top - 22 * unit} r={5 * unit}
              stroke-width={1.5 * unit} class="cursor-grab active:cursor-grabbing"
              onpointerdown={(event) => startLabelTransform(event, 'label-rotate')}>
              <title>Rotate label</title>
            </circle>
            {#each [left, right] as cx}
              {#each [top, bottom] as cy}
                <rect role="presentation" x={cx - 4 * unit} y={cy - 4 * unit} width={8 * unit} height={8 * unit}
                  stroke-width={1.5 * unit} class={cx === left && cy === top || cx === right && cy === bottom ? 'cursor-nwse-resize' : 'cursor-nesw-resize'}
                  onpointerdown={(event) => startLabelTransform(event, 'label-scale')}>
                  <title>Scale label</title>
                </rect>
              {/each}
            {/each}
          </g>
        {/if}

        <!-- Active vertex handles & center pin -->
        {#if selectedBounds && tool === 'transform'}
          {@const selZoom = viewport.viewBox.width / Math.max(1, activeBounds.width)}
          {@const selScale = Math.max(0.2, Math.min(1, Math.pow(selZoom, 0.55)))}
          {@const selHandle = 7 * selScale}
          {@const selHalf = selHandle / 2}
          {@const selStick = 20 * selScale}
          {@const selRotR = 5 * selScale}
          {@const rotX = (selectedBounds.minX + selectedBounds.maxX) / 2}
          {@const rotY = selectedBounds.minY - selStick}
          {@const rotDeg = (selectedRotation * 180) / Math.PI}
          <g transform={`rotate(${rotDeg} ${selectedBounds.cx} ${selectedBounds.cy})`}>
            {#if transformMode === 'scale'}
              <rect
                x={selectedBounds.minX}
                y={selectedBounds.minY}
                width={selectedBounds.maxX - selectedBounds.minX}
                height={selectedBounds.maxY - selectedBounds.minY}
                fill="none"
                stroke="var(--color-brand-crimson)"
                stroke-width={1.2 * selScale}
                stroke-dasharray={`${4 * selScale} ${3 * selScale}`}
                pointer-events="none"
              />
              {#each selectedTransformHandles as handle (handle.id)}
                <rect
                  role="presentation"
                  x={handle.x - selHalf}
                  y={handle.y - selHalf}
                  width={selHandle}
                  height={selHandle}
                  rx={1.5 * selScale}
                  fill="#fff"
                  stroke="var(--color-brand-crimson)"
                  stroke-width={1.5 * selScale}
                  class={handle.cursor}
                  onpointerdown={(e) => startSelectedScale(e, handle.id)}
                >
                  <title>Resize shape (hold Shift on corners to keep aspect ratio)</title>
                </rect>
              {/each}
            {/if}
            <line
              x1={rotX}
              y1={selectedBounds.minY}
              x2={rotX}
              y2={rotY}
              stroke="var(--color-brand-crimson)"
              stroke-width={1.5 * selScale}
              stroke-dasharray={`${3 * selScale} ${2 * selScale}`}
              pointer-events="none"
            />
            <circle
              role="presentation"
              cx={rotX}
              cy={rotY}
              r={selRotR}
              fill="#fff"
              stroke="var(--color-brand-crimson)"
              stroke-width={2 * selScale}
              class="cursor-grab active:cursor-grabbing"
              onpointerdown={startSelectedRotate}
            >
              <title>Rotate shape (hold Shift for 15° steps)</title>
            </circle>
          </g>
        {/if}
        {#if editablePath && tool === 'transform' && transformMode === 'warp'}
          {@const vScale = Math.max(0.2, Math.min(1, Math.pow(viewport.viewBox.width / Math.max(1, activeBounds.width), 0.55)))}
          {#each editablePath.points as pt, idx (idx)}
            {@const nextIdx = (idx + 1) % editablePath.points.length}
            {#if editablePath.closed || nextIdx !== 0}
              {@const nextPt = editablePath.points[nextIdx]!}
              <circle
                role="presentation"
                cx={(pt.x + nextPt.x) / 2}
                cy={(pt.y + nextPt.y) / 2}
                r={3.5 * vScale}
                fill="var(--color-surface-card)"
                stroke="var(--color-brand-crimson)"
                stroke-width={1.25 * vScale}
                class="cursor-copy opacity-75 hover:opacity-100"
                onpointerdown={(e) => {
                  e.stopPropagation();
                  addVertexAtMidpoint(idx);
                }}
              />
            {/if}
            <circle
              role="presentation"
              cx={pt.x}
              cy={pt.y}
              r={4.5 * vScale}
              fill="#fff"
              stroke="var(--color-brand-crimson)"
              stroke-width={1.5 * vScale}
              class="cursor-move"
              onpointerdown={(e) => {
                e.stopPropagation();
                dragKind = 'vertex';
                dragVertexIdx = idx;
                dragSnapshot = geometrySnapshot();
              }}
              ondblclick={(e) => {
                e.stopPropagation();
                removeVertex(idx);
              }}
            />
          {/each}
        {/if}

        {#if selection && selection.type !== 'path'}
          <circle
            role="presentation"
            cx={stagedX}
            cy={stagedY}
            r={selectedLabel ? 3 : 6}
            fill="var(--color-brand-gold)"
            stroke="var(--color-ink-primary)"
            stroke-width="1.5"
            class="cursor-move"
            onpointerdown={(e) => {
              e.stopPropagation();
              dragKind = 'center';
              dragSnapshot = geometrySnapshot();
            }}
          />
        {/if}

        <!-- Pending newly drawn shape (before Create is submitted) -->
        {#if pendingShape?.kind === 'closed' && pendingShape.svgPath}
          <path
            role="presentation"
            d={pendingShape.svgPath}
            fill="var(--color-brand-crimson-wash)"
            fill-opacity="0.7"
            stroke="var(--color-brand-crimson)"
            stroke-width="2"
            class="cursor-move"
            onpointerdown={(e) => {
              if (!pendingParsed) return;
              e.stopPropagation();
              const pt = clientPointToSvg(viewport.svgEl ?? null, e.clientX, e.clientY);
              if (!pt) return;
              dragKind = 'pending-move';
              dragOrigin = pt;
              dragBasePoints = pendingParsed.points.map((p) => ({ ...p }));
            }}
          />
          <text
            x={pendingShape.x}
            y={pendingShape.y}
            text-anchor="middle"
            dominant-baseline="central"
            font-size="11"
            font-weight="700"
            fill="var(--color-brand-crimson)"
            class="pointer-events-none select-none"
          >
            {newShortLabel || newName || 'NEW'}
          </text>

          {#if pendingBounds}
            {@const pendScale = Math.max(0.2, Math.min(1, Math.pow(viewport.viewBox.width / Math.max(1, activeBounds.width), 0.55)))}
            {@const pendHandle = 8 * pendScale}
            {@const pendHalf = pendHandle / 2}
            {@const pendStick = 22 * pendScale}
            {@const rotX = (pendingBounds.minX + pendingBounds.maxX) / 2}
            {@const rotY = pendingBounds.minY - pendStick}
            {@const rotDeg = (pendingRotation * 180) / Math.PI}
            <g transform={`rotate(${rotDeg} ${pendingBounds.cx} ${pendingBounds.cy})`}>
              <rect
                x={pendingBounds.minX}
                y={pendingBounds.minY}
                width={pendingBounds.maxX - pendingBounds.minX}
                height={pendingBounds.maxY - pendingBounds.minY}
                fill="none"
                stroke="var(--color-brand-crimson)"
                stroke-width={1 * pendScale}
                stroke-dasharray={`${4 * pendScale} ${3 * pendScale}`}
                class="pointer-events-none"
              />
              <line
                x1={rotX}
                y1={pendingBounds.minY}
                x2={rotX}
                y2={rotY}
                stroke="var(--color-brand-crimson)"
                stroke-width={1 * pendScale}
                class="pointer-events-none"
              />
              <circle
                role="presentation"
                cx={rotX}
                cy={rotY}
                r={4.5 * pendScale}
                fill="#fff"
                stroke="var(--color-brand-crimson)"
                stroke-width={1.5 * pendScale}
                class="cursor-grab active:cursor-grabbing"
                onpointerdown={startPendingRotate}
              />
              {#each pendingCornerRotateZones as z (z.id)}
                <circle
                  role="presentation"
                  cx={z.x}
                  cy={z.y}
                  r={10 * pendScale}
                  fill="transparent"
                  class="cursor-grab active:cursor-grabbing"
                  onpointerdown={startPendingRotate}
                />
              {/each}
              {#each pendingTransformHandles as h (h.id)}
                <rect
                  role="presentation"
                  x={h.x - pendHalf}
                  y={h.y - pendHalf}
                  width={pendHandle}
                  height={pendHandle}
                  fill="#fff"
                  stroke="var(--color-brand-crimson)"
                  stroke-width={1.5 * pendScale}
                  class={h.cursor}
                  onpointerdown={(e) => {
                    if (!pendingParsed || !pendingBounds) return;
                    e.stopPropagation();
                    const center = { x: pendingBounds.cx, y: pendingBounds.cy };
                    dragKind = 'pending-scale';
                    dragHandle = h.id;
                    dragRotateCenter = center;
                    dragBaseRotation = pendingRotation;
                    dragBasePoints = pendingParsed.points.map((p) => ({ ...p }));
                    dragBaseLocalPoints = pendingParsed.points.map((p) =>
                      rotatePoint(p, center, -pendingRotation),
                    );
                    dragBaseBounds = {
                      minX: pendingBounds.minX,
                      minY: pendingBounds.minY,
                      maxX: pendingBounds.maxX,
                      maxY: pendingBounds.maxY,
                    };
                  }}
                />
              {/each}
            </g>
          {/if}

          {#if pendingParsed && pendingParsed.points.length !== 4}
            {#each pendingParsed.points as pt, idx (idx)}
              <circle
                role="presentation"
                cx={pt.x}
                cy={pt.y}
                r="4.5"
                fill="#fff"
                stroke="var(--color-brand-crimson)"
                stroke-width="1.5"
                class="cursor-move"
                onpointerdown={(e) => {
                  e.stopPropagation();
                  dragKind = 'pending-vertex';
                  dragVertexIdx = idx;
                }}
              />
            {/each}
          {/if}
        {:else if pendingShape && pendingShape.kind !== 'closed'}
          <circle
            role="presentation"
            cx={pendingShape.x}
            cy={pendingShape.y}
            r={pendingShape.kind === 'building-entrance' ? 6 : 8}
            fill={pendingShape.kind === 'building-entrance' ? '#2563eb' : 'var(--color-brand-crimson)'}
            stroke="#fff"
            stroke-width="2"
            class="cursor-move"
            onpointerdown={(e) => {
              e.stopPropagation();
              dragKind = 'pending-gate';
            }}
          />
          <text
            x={pendingShape.x}
            y={pendingShape.y - 12}
            text-anchor="middle"
            font-size="10"
            font-weight="700"
            fill="var(--color-brand-crimson)"
            class="pointer-events-none select-none"
          >
            {newName || (pendingShape.kind === 'building-entrance' ? 'New Building Entrance' : 'New Gate')}
          </text>
        {/if}

        <!-- Live drawing preview -->
        {#if tool === 'rect' && rectStart && rectCurrent}
          <path
            d={rectToSvgPath(rectStart.x, rectStart.y, rectCurrent.x, rectCurrent.y)}
            fill="var(--color-brand-crimson-wash)"
            fill-opacity="0.5"
            stroke="var(--color-brand-crimson)"
            stroke-width="2"
            stroke-dasharray="5 3"
          />
        {/if}

        {#if (tool === 'polygon' || drawingLine) && polyPoints.length > 0}
          <path
            d={serializeVertices(cursorPoint ? [...polyPoints, cursorPoint] : polyPoints, false)}
            fill={tool === 'polygon' ? 'var(--color-brand-crimson-wash)' : 'none'}
            fill-opacity="0.4"
            stroke={tool === 'river' ? '#38bdf8' : 'var(--color-brand-crimson)'}
            stroke-width={tool === 'river' ? 6 : 2}
            stroke-dasharray="5 3"
          />
          {#each polyPoints as pt, i (i)}
            {@const canClose = i === 0 && cursorPoint !== null && isNearPolygonStart(cursorPoint)}
            <circle
              cx={pt.x}
              cy={pt.y}
              r={canClose ? 7.5 : 4.5}
              fill={canClose ? 'var(--color-brand-gold)' : 'var(--color-brand-crimson)'}
              stroke="#fff"
              stroke-width="1.5"
            />
          {/each}
        {/if}
        </g>

        {#if editingBoundaries}
          {@const bScale = Math.max(0.25, Math.min(1, Math.pow(viewport.viewBox.width / Math.max(1, activeBounds.width), 0.55)))}
          {#each boundaryRings as ring, rIdx (rIdx)}
            {#each ring as pt, vIdx (vIdx)}
              {@const nextPt = ring[(vIdx + 1) % ring.length]!}
              <circle
                role="presentation"
                cx={(pt.x + nextPt.x) / 2}
                cy={(pt.y + nextPt.y) / 2}
                r={3.5 * bScale}
                fill="var(--color-surface-card)"
                stroke="var(--color-brand-crimson)"
                stroke-width={1.25 * bScale}
                class="cursor-copy opacity-80 hover:opacity-100"
                onpointerdown={(e) => {
                  e.stopPropagation();
                  const next = boundaryRings.map((r, ri) =>
                    ri === rIdx
                      ? [...r.slice(0, vIdx + 1), { x: (pt.x + nextPt.x) / 2, y: (pt.y + nextPt.y) / 2 }, ...r.slice(vIdx + 1)]
                      : r,
                  );
                  stagedPerimeterPath = serializeMultiSubpathPolygons(next);
                }}
              />
              <circle
                role="presentation"
                cx={pt.x}
                cy={pt.y}
                r={5 * bScale}
                fill="#fff"
                stroke="var(--color-brand-crimson)"
                stroke-width={1.75 * bScale}
                class="cursor-move"
                onpointerdown={(e) => {
                  e.stopPropagation();
                  boundaryDrag = { ring: rIdx, vertex: vIdx };
                }}
                ondblclick={(e) => {
                  e.stopPropagation();
                  if (ring.length <= 3) return;
                  const next = boundaryRings.map((r, ri) =>
                    ri === rIdx ? r.filter((_, vi) => vi !== vIdx) : r,
                  );
                  stagedPerimeterPath = serializeMultiSubpathPolygons(next);
                }}
              >
                <title>Drag to move vertex (double-click to remove)</title>
              </circle>
            {/each}
          {/each}
        {/if}
      </svg>
    </section>
  </div>
</div>


