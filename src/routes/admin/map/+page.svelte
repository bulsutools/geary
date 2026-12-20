<script lang="ts">
  import { confirmApplicabilityChange, confirmResourceRemoval } from '#lib/admin-relationship-impact';
  import AdminRelationshipLink from '#lib/components/AdminRelationshipLink.svelte';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  import type { CampusLocation, LocationCategory } from '#lib/map-types';
  import { DEFAULT_MAP_VIEWBOX, type ViewBoxRect } from '#lib/map-search';
  import {
    clientPointToSvg,
    computeCentroid,
    parseEditableVertices,
    rectToSvgPath,
    serializeVertices,
    translateSvgPath,
    type MapPoint,
  } from '#lib/map-editor';
  import { createMapViewport } from '#lib/components/campus-map/viewport.svelte';

  type ToolMode = 'select' | 'rect' | 'polygon' | 'path' | 'gate' | 'building-entrance';
  type Selection =
    | { type: 'building'; id: string }
    | { type: 'park'; index: number }
    | { type: 'gate'; index: number }
    | { type: 'path'; group: 'main' | 'campus2'; index: number }
    | null;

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
  }

  const { data, form }: PageProps = $props();
  const viewport = createMapViewport();

  function formatViewBox(vb: ViewBoxRect): string {
    return `${vb.x} ${vb.y} ${vb.width} ${vb.height}`;
  }

  let tool = $state<ToolMode>('select');
  let selection = $state<Selection>(null);
  let directoryQuery = $state('');
  let pendingShape = $state<PendingShape | null>(null);
  let createTarget = $state<'building' | 'park'>('building');

  // Staged geometry for the active selection
  let stagedPath = $state('');
  let stagedX = $state(0);
  let stagedY = $state(0);
  let stagedName = $state('');
  let stagedShortLabel = $state('');
  let stagedInteractive = $state(true);
  let stagedFloors = $state('');
  let stagedSummary = $state('');
  let stagedPaths = $state<string[]>([]);
  let stagedCampus2Paths = $state<string[]>([]);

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
    | 'pending-scale'
    | 'pending-rotate'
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
  let dragBaseRotation = $state(0);
  let dragBaseLocalPoints = $state<MapPoint[]>([]);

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

  // Locations & colleges forms
  let locId = $state('');
  let locName = $state('');
  let locFloor = $state('');
  let locCategory = $state<LocationCategory>('administration');
  let locKeywords = $state('');
  let locNotes = $state('');
  let locArticleSlug = $state('');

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

  let deletedBuildingIds = $state<string[]>([]);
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
    stagedPaths = [...data.paths];
    stagedCampus2Paths = [...data.campus2Paths];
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
    if (form?.createdBuildingId) {
      pendingShape = null;
      selectBuilding(form.createdBuildingId);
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

  const pendingTransformHandles = $derived.by(() => {
    if (!pendingBounds) return [] as Array<{ id: TransformHandle; x: number; y: number; cursor: string }>;
    const { minX, minY, maxX, maxY } = pendingBounds;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const handles: Array<{ id: TransformHandle; x: number; y: number; cursor: string }> = [
      { id: 'nw', x: minX, y: minY, cursor: 'cursor-nwse-resize' },
      { id: 'n', x: midX, y: minY, cursor: 'cursor-ns-resize' },
      { id: 'ne', x: maxX, y: minY, cursor: 'cursor-nesw-resize' },
      { id: 'e', x: maxX, y: midY, cursor: 'cursor-ew-resize' },
      { id: 'se', x: maxX, y: maxY, cursor: 'cursor-nwse-resize' },
      { id: 's', x: midX, y: maxY, cursor: 'cursor-ns-resize' },
      { id: 'sw', x: minX, y: maxY, cursor: 'cursor-nesw-resize' },
      { id: 'w', x: minX, y: midY, cursor: 'cursor-ew-resize' },
    ];
    return handles;
  });

  function isNearPolygonStart(pt: MapPoint): boolean {
    if (tool !== 'polygon' || polyPoints.length < 3) return false;
    const first = polyPoints[0]!;
    return Math.hypot(pt.x - first.x, pt.y - first.y) <= 12;
  }

  function commitActiveEditsToMap() {
    const sel = selection;
    if (!sel) return;
    if (sel.type === 'building') {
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

  const isPathsDirty = $derived(JSON.stringify(stagedPaths) !== JSON.stringify(data.paths));
  const isCampus2PathsDirty = $derived(
    JSON.stringify(stagedCampus2Paths) !== JSON.stringify(data.campus2Paths),
  );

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
    isPathsDirty ||
      isCampus2PathsDirty ||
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
      ...(isPathsDirty ? { paths: stagedPaths } : {}),
      ...(isCampus2PathsDirty ? { campus2Paths: stagedCampus2Paths } : {}),
    });
  });

  function saveStagedChanges() {
    const formEl = document.getElementById('universal-save-form') as HTMLFormElement | null;
    formEl?.requestSubmit();
  }

  function discardStagedChanges() {
    stagedPaths = [...data.paths];
    stagedCampus2Paths = [...data.campus2Paths];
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

  const filteredBuildings = $derived.by(() => {
    const q = directoryQuery.trim().toLowerCase();
    if (!q) return visibleBuildings;
    return visibleBuildings.filter(
      (b) => b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q),
    );
  });

  function clearHistory() {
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
    if (sel.group === 'campus2') {
      stagedCampus2Paths = stagedCampus2Paths.map((p, i) => (i === sel.index ? nextPath : p));
    } else {
      stagedPaths = stagedPaths.map((p, i) => (i === sel.index ? nextPath : p));
    }
  }

  function applySnapshot(snap: HistorySnapshot) {
    stagedPath = snap.svgPath;
    stagedX = snap.centerX;
    stagedY = snap.centerY;
    updateSelectedPath(snap.svgPath);
  }

  function undo() {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    redoStack = [...redoStack, { svgPath: stagedPath, centerX: stagedX, centerY: stagedY }];
    undoStack = undoStack.slice(0, -1);
    applySnapshot(prev);
  }

  function redo() {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    undoStack = [...undoStack, { svgPath: stagedPath, centerX: stagedX, centerY: stagedY }];
    redoStack = redoStack.slice(0, -1);
    applySnapshot(next);
  }

  function selectBuilding(id: string) {
    commitActiveEditsToMap();
    const b = visibleBuildings.find((item) => item.id === id);
    if (!b) return;
    pendingShape = null;
    selection = { type: 'building', id: b.id };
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

  function selectPath(index: number, group: 'main' | 'campus2' = 'main') {
    commitActiveEditsToMap();
    const list = group === 'campus2' ? stagedCampus2Paths : stagedPaths;
    const p = list[index];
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
    locCategory = 'administration';
    locKeywords = '';
    locNotes = '';
    locArticleSlug = '';
  }

  onMount(() => {
    const building = data.buildings.find((item) => item.id === page.url.searchParams.get('building'));
    if (!building) return;
    selectBuilding(building.id);
    const location = building.locations.find((item) => item.id === page.url.searchParams.get('location'));
    if (location) editLocation(location);
  });

  function editLocation(loc: CampusLocation) {
    locId = loc.id;
    locName = loc.name;
    locFloor = loc.floor ?? '';
    locCategory = loc.category;
    locKeywords = (loc.keywords ?? []).join(', ');
    locNotes = loc.notes ?? '';
    locArticleSlug = loc.articleSlug ?? '';
  }

  function resetCollege() {
    colId = '';
    colName = '';
    colKeywords = '';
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
    } else if (tool === 'path') {
      const svgPath = serializeVertices(polyPoints, false);
      stagedPaths = [...stagedPaths, svgPath];
      const newIndex = stagedPaths.length - 1;
      polyPoints = [];
      tool = 'select';
      selectPath(newIndex);
    }
  }

  function beginMoveActiveShape(event: PointerEvent) {
    if (tool !== 'select' || !stagedPath) return;
    const pt = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (!pt) return;
    event.stopPropagation();
    dragKind = 'move-shape';
    dragOrigin = pt;
    dragSnapshot = { svgPath: stagedPath, centerX: stagedX, centerY: stagedY };
  }

  function handleCanvasPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    const pt = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (!pt) return;

    if (tool === 'rect') {
      rectStart = pt;
      rectCurrent = pt;
      return;
    }
    if (tool === 'polygon' || tool === 'path') {
      if (isNearPolygonStart(pt)) {
        finishPolyOrPath();
        return;
      }
      polyPoints = [...polyPoints, pt];
      return;
    }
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

  function handleCanvasPointerMove(event: PointerEvent) {
    const pt = clientPointToSvg(viewport.svgEl ?? null, event.clientX, event.clientY);
    if (pt) cursorPoint = pt;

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
      rectCurrent = pt;
      return;
    }

    if (tool === 'select') {
      viewport.handlePointerMove(event);
    }
  }

  function handleCanvasPointerUp(event: PointerEvent) {
    if (dragKind) {
      if (
        dragSnapshot &&
        (dragSnapshot.svgPath !== stagedPath ||
          dragSnapshot.centerX !== stagedX ||
          dragSnapshot.centerY !== stagedY)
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

    if (tool === 'select') {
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
    pushSnapshot({ svgPath: stagedPath, centerX: stagedX, centerY: stagedY });
    const nextPts = [...pts.slice(0, index + 1), mid, ...pts.slice(index + 1)];
    stagedPath = serializeVertices(nextPts, editablePath.closed);
    updateSelectedPath(stagedPath);
  }

  function removeVertex(index: number) {
    if (!editablePath) return;
    const minPts = editablePath.closed ? 3 : 2;
    if (editablePath.points.length <= minPts) return;
    pushSnapshot({ svgPath: stagedPath, centerX: stagedX, centerY: stagedY });
    const nextPts = editablePath.points.filter((_, i) => i !== index);
    stagedPath = serializeVertices(nextPts, editablePath.closed);
    updateSelectedPath(stagedPath);
  }
</script>

<div class="flex min-h-0 flex-1 flex-col gap-3">
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-card px-4 py-2.5">
    <div class="flex min-w-0 items-center gap-3">
      <h1 class="truncate font-heading text-base font-bold text-ink-primary sm:text-lg">
        Campus Map Editor
      </h1>
      <span
        role="status"
        class={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
          isStagedDirty || pendingShape
            ? 'border-brand-crimson/30 bg-brand-crimson-wash text-brand-crimson'
            : 'border-border-subtle bg-canvas-paper text-ink-secondary'
        }`}
      >
        <span
          aria-hidden="true"
          class={`h-1.5 w-1.5 rounded-full ${
            isStagedDirty || pendingShape ? 'bg-brand-crimson' : 'bg-emerald-600 dark:bg-emerald-400'
          }`}
        ></span>
        {pendingShape ? 'New shape' : isStagedDirty ? 'Unsaved changes' : 'Saved'}
      </span>
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      {#each [
        { id: 'select', label: 'Select' },
        { id: 'rect', label: 'Draw Rect' },
        { id: 'polygon', label: 'Draw Polygon' },
        { id: 'path', label: 'Draw Walkway' },
        { id: 'gate', label: 'Add Gate' },
        { id: 'building-entrance', label: 'Add Building Entrance' },
      ] as item (item.id)}
        <button
          type="button"
          onclick={() => setTool(item.id as ToolMode)}
          class={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            tool === item.id
              ? 'bg-brand-crimson-solid text-white'
              : 'border border-border-subtle bg-canvas-paper text-ink-secondary hover:border-brand-crimson hover:text-ink-primary'
          }`}
        >
          {item.label}
        </button>
      {/each}

      <span aria-hidden="true" class="mx-1 h-5 w-px bg-border-subtle"></span>

      <button
        type="button"
        disabled={undoStack.length === 0}
        onclick={undo}
        class="cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        Undo
      </button>
      <button
        type="button"
        disabled={redoStack.length === 0}
        onclick={redo}
        class="cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        Redo
      </button>

      {#if isStagedDirty}
        <span aria-hidden="true" class="mx-1 h-5 w-px bg-border-subtle"></span>
        <button
          type="button"
          onclick={discardStagedChanges}
          class="cursor-pointer rounded-lg border border-border-subtle bg-canvas-paper px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary"
        >
          Discard
        </button>
        <button
          type="button"
          onclick={saveStagedChanges}
          disabled={pendingShape?.kind === 'building-entrance'}
          class="cursor-pointer rounded-lg bg-brand-crimson-solid px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Save
        </button>
      {/if}
    </div>
  </div>

  <form id="universal-save-form" method="POST" action="?/saveAll" use:enhance={async ({ formData, cancel }) => {
    const payload = JSON.parse(String(formData.get('payloadJson'))) as { updatedBuildings: { id: string; interactive: boolean }[] };
    for (const building of payload.updatedBuildings) {
      const current = data.buildings.find((item) => item.id === building.id);
      if (current?.interactive !== false && building.interactive === false) {
        if (!await confirmApplicabilityChange({ domain: 'map', id: building.id })) {
          cancel();
          return;
        }
      }
    }
  }} class="hidden">
    <input type="hidden" name="payloadJson" value={universalPayload} />
  </form>

  {#if form?.error}
    <p role="alert" class="shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2 text-sm text-brand-crimson">
      {form.error}
    </p>
  {/if}

  <div class="relative min-h-[600px] flex-1 overflow-hidden rounded-xl border border-border-subtle bg-surface-subtle lg:min-h-0">
    <div class="pointer-events-none absolute inset-x-3 top-3 bottom-3 z-20 flex flex-col gap-2.5 sm:right-auto sm:w-[360px] lg:w-[400px]">
      <div class="pointer-events-auto shrink-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-md">
        <div class="relative flex items-center">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="pointer-events-none absolute left-4 h-4 w-4 text-ink-muted"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
          <input type="search" bind:value={directoryQuery} disabled={Boolean(pendingShape)} aria-label="Filter buildings" placeholder="Search buildings..." class="w-full bg-transparent py-3.5 pr-4 pl-11 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-crimson/30 disabled:cursor-not-allowed disabled:opacity-60" />
        </div>
        {#if selection && directoryQuery.trim()}
          <div aria-label="Matching buildings" class="max-h-40 overflow-y-auto border-t border-border-subtle p-1">
            {#each filteredBuildings as b (b.id)}
              <button type="button" onclick={() => { selectBuilding(b.id); directoryQuery = ''; }} class="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary">
                <span class="truncate">{b.name}</span><span class="shrink-0 text-xs text-ink-muted">{b.locations.length}</span>
              </button>
            {:else}
              <p class="px-3 py-2 text-sm text-ink-secondary">No matching buildings.</p>
            {/each}
          </div>
        {/if}
      </div>
      <aside aria-label="Map editor details" class="pointer-events-auto min-h-0 max-h-[42vh] space-y-4 overflow-y-auto rounded-2xl shadow-md [scrollbar-width:thin] lg:max-h-full">
      {#if pendingShape}
        <section class="rounded-xl border border-brand-crimson/40 bg-surface-card p-4 sm:p-5">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-brand-crimson">
              {pendingShape.kind === 'gate' ? 'New Gate' : pendingShape.kind === 'building-entrance' ? 'New Building Entrance' : 'New Map Shape'}
            </h2>
            <button
              type="button"
              onclick={() => (pendingShape = null)}
              class="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink-primary"
            >
              Discard
            </button>
          </div>

          {#if pendingShape.kind !== 'closed'}
            <form method="POST" action="?/saveGate" class="mt-3 grid grid-cols-2 gap-3" onsubmit={(event) => {
              if (pendingShape?.kind !== 'building-entrance') return;
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const name = String(fields.get('name') ?? '').trim();
              const x = Number(fields.get('x'));
              const y = Number(fields.get('y'));
              if (!name || !Number.isFinite(x) || !Number.isFinite(y)) return;
              const index = visibleGates.length;
              newEntrances = [...newEntrances, { id: nextEntranceId--, name, x, y, kind: 'building-entrance' }];
              pendingShape = null;
              selection = { type: 'gate', index };
              stagedName = name;
              stagedX = x;
              stagedY = y;
              stagedPath = '';
              clearHistory();
            }}>
              <input type="hidden" name="kind" value={pendingShape.kind} />
              <label class="col-span-2 block text-sm">
                <span class="font-medium text-ink-primary">{pendingShape.kind === 'gate' ? 'Gate Name' : 'Entrance Name'}</span>
                <input name="name" bind:value={newName} required placeholder={pendingShape.kind === 'gate' ? 'e.g. Gate 5' : 'e.g. Main Entrance'} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
              </label>
              <label class="block text-sm">
                <span class="font-medium text-ink-primary">X</span>
                <input name="x" type="number" step="0.1" value={pendingShape.x} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
              </label>
              <label class="block text-sm">
                <span class="font-medium text-ink-primary">Y</span>
                <input name="y" type="number" step="0.1" value={pendingShape.y} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
              </label>
              <button type="submit" class="col-span-2 cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white">
                Create {pendingShape.kind === 'gate' ? 'gate' : 'building entrance'}
              </button>
            </form>
          {:else}
            <div class="mt-3 flex gap-2">
              <button
                type="button"
                onclick={() => (createTarget = 'building')}
                class={`flex-1 cursor-pointer rounded-lg py-1.5 text-xs font-semibold ${
                  createTarget === 'building'
                    ? 'bg-brand-crimson-wash text-brand-crimson ring-1 ring-brand-crimson'
                    : 'border border-border-subtle text-ink-secondary'
                }`}
              >
                Building
              </button>
              <button
                type="button"
                onclick={() => (createTarget = 'park')}
                class={`flex-1 cursor-pointer rounded-lg py-1.5 text-xs font-semibold ${
                  createTarget === 'park'
                    ? 'bg-brand-crimson-wash text-brand-crimson ring-1 ring-brand-crimson'
                    : 'border border-border-subtle text-ink-secondary'
                }`}
              >
                Park / Green
              </button>
            </div>

            {#if createTarget === 'building'}
              <form method="POST" action="?/createBuilding" class="mt-3 grid grid-cols-2 gap-3">
                <input type="hidden" name="svgPath" value={pendingShape.svgPath} />
                <input type="hidden" name="centerX" value={pendingShape.x} />
                <input type="hidden" name="centerY" value={pendingShape.y} />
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
                  <span class="font-medium text-ink-primary">Summary</span>
                  <textarea name="summary" rows={2} bind:value={newSummary} required class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm"></textarea>
                </label>
                <button type="submit" class="col-span-2 cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white">
                  Create building
                </button>
              </form>
            {:else}
              <form method="POST" action="?/savePark" class="mt-3 grid grid-cols-1 gap-3">
                <input type="hidden" name="svgPath" value={pendingShape.svgPath} />
                <input type="hidden" name="centerX" value={pendingShape.x} />
                <input type="hidden" name="centerY" value={pendingShape.y} />
                <label class="block text-sm">
                  <span class="font-medium text-ink-primary">Park / Area Name</span>
                  <input name="name" bind:value={newName} required placeholder="e.g. Bamboo Grove" class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
                </label>
                <button type="submit" class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white">
                  Create park
                </button>
              </form>
            {/if}
          {/if}
        </section>
      {:else if selection?.type === 'building' && selectedBuilding}
        <section class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Building · {selectedBuilding.id}
            </h2>
            <button
              type="button"
              onclick={() => {
                commitActiveEditsToMap();
                selection = null;
              }}
              class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline"
            >
              Deselect
            </button>
          </div>

          <AdminRelationshipLink domain="map" id={selectedBuilding.id} />
          <form id="save-building-form" method="POST" action="?/saveBuilding" class="mt-3 grid grid-cols-2 gap-3">
            <input type="hidden" name="id" value={selectedBuilding.id} />
            <label class="col-span-2 block text-sm">
              <span class="font-medium text-ink-primary">Name</span>
              <input name="name" bind:value={stagedName} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">Short Label</span>
              <input name="shortLabel" bind:value={stagedShortLabel} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">Floors</span>
              <input name="floors" type="number" min="1" bind:value={stagedFloors} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">Label X</span>
              <input name="centerX" type="number" step="0.1" bind:value={stagedX} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">Label Y</span>
              <input name="centerY" type="number" step="0.1" bind:value={stagedY} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="col-span-2 flex items-center gap-2 text-sm text-ink-primary">
              <input type="checkbox" name="interactive" bind:checked={stagedInteractive} class="h-4 w-4 accent-brand-crimson" />
              Interactive on public map
            </label>
            <label class="col-span-2 block text-sm">
              <span class="font-medium text-ink-primary">Summary</span>
              <textarea name="summary" rows={2} bind:value={stagedSummary} required class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm"></textarea>
            </label>
            <label class="col-span-2 block text-sm">
              <span class="font-medium text-ink-primary">SVG Path</span>
              <textarea name="svgPath" rows={2} bind:value={stagedPath} required class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-1.5 font-mono text-xs"></textarea>
            </label>
          </form>

          <div class="mt-3 flex items-center justify-end">
            <button
              type="button"
              onclick={async () => {
                const id = selectedBuilding.id;
                if (!await confirmResourceRemoval({ domain: 'map', id })) return;
                deletedBuildingIds = [...deletedBuildingIds, id];
                selection = null;
              }}
              class="cursor-pointer rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash"
            >
              Delete building
            </button>
          </div>
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Colleges ({selectedBuilding.colleges?.length ?? 0})
          </h3>
          <div class="mt-2.5 space-y-1.5">
            {#each selectedBuilding.colleges ?? [] as col (col.id)}
              <div class="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas-paper px-3 py-2 text-xs">
                <span class="font-medium text-ink-primary">{col.name}</span>
                <form method="POST" action="?/deleteCollege">
                  <input type="hidden" name="buildingId" value={selectedBuilding.id} />
                  <input type="hidden" name="collegeId" value={col.id} />
                  <button type="submit" class="cursor-pointer font-medium text-brand-crimson hover:underline">Remove</button>
                </form>
              </div>
            {/each}
          </div>
          <form method="POST" action="?/saveCollege" class="mt-3 grid grid-cols-1 gap-2">
            <input type="hidden" name="buildingId" value={selectedBuilding.id} />
            <input type="hidden" name="collegeId" value={colId} />
            <input name="name" bind:value={colName} required placeholder="Add college name..." class="h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs" />
            <div class="flex gap-2">
              <input name="keywords" bind:value={colKeywords} placeholder="Keywords (comma-separated)" class="h-9 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs" />
              <button type="submit" class="cursor-pointer rounded-lg bg-brand-crimson-solid px-3 py-1.5 text-xs font-semibold text-white">
                Add
              </button>
            </div>
          </form>
        </section>

        <section class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Locations ({selectedBuilding.locations.length})
            </h3>
            {#if locId}
              <button type="button" onclick={resetLocation} class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline">
                Cancel edit
              </button>
            {/if}
          </div>

          <div class="mt-2.5 space-y-2">
            {#each selectedBuilding.locations as loc (loc.id)}
              <div class="flex items-start justify-between gap-2 rounded-lg border border-border-subtle bg-canvas-paper px-3 py-2 text-xs">
                <div class="min-w-0">
                  <p class="font-medium text-ink-primary">{loc.name}</p>
                  <p class="text-ink-muted">{data.categoryLabels[loc.category]}{loc.floor ? ` · ${loc.floor}` : ''}</p>
                </div>
                <div class="flex shrink-0 items-center gap-2">
                  <AdminRelationshipLink domain="map" id={`${selectedBuilding.id}::${loc.id}`} label="Relationships" />
                  <button type="button" onclick={() => editLocation(loc)} class="cursor-pointer font-medium text-ink-secondary hover:text-brand-crimson">Edit</button>
                  <form method="POST" action="?/deleteLocation" use:enhance={async ({ cancel }) => {
                    if (!await confirmResourceRemoval({ domain: 'map', id: `${selectedBuilding.id}::${loc.id}` })) cancel();
                  }}>
                    <input type="hidden" name="buildingId" value={selectedBuilding.id} />
                    <input type="hidden" name="locationId" value={loc.id} />
                    <button type="submit" class="cursor-pointer font-medium text-brand-crimson hover:underline">Del</button>
                  </form>
                </div>
              </div>
            {/each}
          </div>

          <form method="POST" action="?/saveLocation" class="mt-3 grid grid-cols-2 gap-2.5 border-t border-border-subtle pt-3">
            <input type="hidden" name="buildingId" value={selectedBuilding.id} />
            <input type="hidden" name="locationId" value={locId} />
            <input name="name" bind:value={locName} required placeholder="Location name" class="col-span-2 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs" />
            <input name="floor" bind:value={locFloor} placeholder="Floor (e.g. 2nd Floor)" class="h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs" />
            <select name="category" bind:value={locCategory} class="h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-2 text-xs">
              {#each Object.entries(data.categoryLabels) as [key, label] (key)}
                <option value={key}>{label}</option>
              {/each}
            </select>
            <input name="keywords" bind:value={locKeywords} placeholder="Keywords (comma-separated)" class="col-span-2 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs" />
            <input name="articleSlug" bind:value={locArticleSlug} placeholder="Legacy guide pointer (optional)" aria-label="Legacy guide pointer" class="col-span-2 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs" />
            <input name="notes" bind:value={locNotes} placeholder="Notes (optional)" class="col-span-2 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-xs" />
            <button type="submit" class="col-span-2 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 py-2 text-xs font-semibold text-white">
              {locId ? 'Update location' : 'Add location'}
            </button>
          </form>
        </section>
      {:else if selection?.type === 'park' && selectedPark}
        <section class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Park / Green</h2>
            <button type="button" onclick={() => { commitActiveEditsToMap(); selection = null; }} class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline">Deselect</button>
          </div>
          <form id="save-park-form" method="POST" action="?/savePark" class="mt-3 grid grid-cols-2 gap-3">
            <input type="hidden" name="id" value={selectedPark.id ?? ''} />
            <label class="col-span-2 block text-sm">
              <span class="font-medium text-ink-primary">Name</span>
              <input name="name" bind:value={stagedName} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">Center X</span>
              <input name="centerX" type="number" step="0.1" bind:value={stagedX} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">Center Y</span>
              <input name="centerY" type="number" step="0.1" bind:value={stagedY} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="col-span-2 block text-sm">
              <span class="font-medium text-ink-primary">SVG Path</span>
              <textarea name="svgPath" rows={3} bind:value={stagedPath} required class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-1.5 font-mono text-xs"></textarea>
            </label>
          </form>
          <div class="mt-3 flex items-center justify-end">
            {#if selectedPark.id}
              <button
                type="button"
                onclick={() => {
                  deletedParkIds = [...deletedParkIds, selectedPark.id!];
                  selection = null;
                }}
                class="cursor-pointer rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash"
              >
                Delete park
              </button>
            {/if}
          </div>
        </section>
      {:else if selection?.type === 'gate' && selectedGate}
        <section class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{selectedGate.kind === 'building-entrance' ? 'Building Entrance' : 'Gate'}</h2>
            <button type="button" onclick={() => { commitActiveEditsToMap(); selection = null; }} class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline">Deselect</button>
          </div>
          <form id="save-gate-form" method="POST" action="?/saveGate" onsubmit={(event) => event.preventDefault()} class="mt-3 grid grid-cols-2 gap-3">
            <input type="hidden" name="id" value={selectedGate.id ?? ''} />
            <input type="hidden" name="kind" value={selectedGate.kind ?? 'gate'} />
            <label class="col-span-2 block text-sm">
              <span class="font-medium text-ink-primary">Name</span>
              <input name="name" bind:value={stagedName} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">X</span>
              <input name="x" type="number" step="0.1" bind:value={stagedX} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
            <label class="block text-sm">
              <span class="font-medium text-ink-primary">Y</span>
              <input name="y" type="number" step="0.1" bind:value={stagedY} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
            </label>
          </form>
          <div class="mt-3 flex items-center justify-end">
            {#if selectedGate.id}
              <button
                type="button"
                onclick={() => {
                  const id = selectedGate.id!;
                  if (id < 0) {
                    newEntrances = newEntrances.filter((entrance) => entrance.id !== id);
                    const { [id]: _removed, ...remaining } = gateEdits;
                    gateEdits = remaining;
                  } else {
                    deletedGateIds = [...deletedGateIds, id];
                  }
                  selection = null;
                }}
                class="cursor-pointer rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash"
              >
                Delete {selectedGate.kind === 'building-entrance' ? 'building entrance' : 'gate'}
              </button>
            {/if}
          </div>
        </section>
      {:else if selection?.type === 'path'}
        {@const pathIdx = selection.index}
        {@const pathGroup = selection.group}
        <section class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {pathGroup === 'campus2' ? `Campus 2 Walkway #${pathIdx + 1}` : `Walkway #${pathIdx + 1}`}
            </h2>
            <button type="button" onclick={() => { commitActiveEditsToMap(); selection = null; }} class="cursor-pointer text-xs font-medium text-brand-crimson hover:underline">Deselect</button>
          </div>
          <label class="mt-3 block text-sm">
            <span class="font-medium text-ink-primary">SVG Path</span>
            <textarea
              rows={3}
              value={stagedPath}
              oninput={(e) => {
                stagedPath = e.currentTarget.value;
                updateSelectedPath(stagedPath);
              }}
              class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 py-1.5 font-mono text-xs"
            ></textarea>
          </label>
          <div class="mt-3 flex items-center justify-end">
            <button
              type="button"
              onclick={() => {
                if (pathGroup === 'campus2') {
                  stagedCampus2Paths = stagedCampus2Paths.filter((_, i) => i !== pathIdx);
                } else {
                  stagedPaths = stagedPaths.filter((_, i) => i !== pathIdx);
                }
                selection = null;
              }}
              class="cursor-pointer rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash"
            >
              Delete walkway
            </button>
          </div>
        </section>
      {:else}
        <section class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5 space-y-4">
          <div>
            <p class="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Buildings ({filteredBuildings.length})
            </p>
            <div class="max-h-64 space-y-1 overflow-y-auto [scrollbar-width:thin]">
              {#each filteredBuildings as b (b.id)}
                <button
                  type="button"
                  onclick={() => { selectBuilding(b.id); directoryQuery = ''; }}
                  class="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                >
                  <span class="truncate">{b.name}</span>
                  <span class="shrink-0 text-ink-muted">{b.locations.length}</span>
                </button>
              {/each}
            </div>
          </div>

          <div>
            <p class="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Parks ({visibleParks.length}) · Gates ({visibleGates.filter((g) => g.kind !== 'building-entrance').length}) · Entrances ({visibleGates.filter((g) => g.kind === 'building-entrance').length}) · Walkways ({stagedPaths.length})
            </p>
            <div class="flex flex-wrap gap-1.5">
              {#each visibleParks as p, i (p.id ?? p.name)}
                <button type="button" onclick={() => selectPark(i)} class="cursor-pointer rounded border border-border-subtle bg-canvas-paper px-2 py-1 text-xs text-ink-secondary hover:border-brand-crimson">
                  {p.name}
                </button>
              {/each}
              {#each visibleGates as g, i (g.id ?? g.name)}
                <button type="button" onclick={() => selectGate(i)} class="cursor-pointer rounded border border-border-subtle bg-canvas-paper px-2 py-1 text-xs text-ink-secondary hover:border-brand-crimson">
                  {g.name}
                </button>
              {/each}
            </div>
          </div>
        </section>
      {/if}
      </aside>
    </div>

    <section class="absolute inset-0 flex min-h-0 flex-col overflow-hidden" aria-label="Campus map canvas">
      <div class="pointer-events-none absolute right-3 bottom-3 z-20 flex items-center gap-1.5">
        <button type="button" onclick={viewport.zoomIn} class="pointer-events-auto cursor-pointer rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-crimson">+</button>
        <button type="button" onclick={viewport.zoomOut} class="pointer-events-auto cursor-pointer rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-crimson">−</button>
        <button type="button" onclick={viewport.resetView} class="pointer-events-auto cursor-pointer rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-crimson">Reset</button>
      </div>

      {#if (tool === 'polygon' || tool === 'path') && polyPoints.length > 0}
        <div class="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border-subtle bg-surface-card px-3.5 py-1.5 shadow-md">
          <span class="text-xs text-ink-secondary">{polyPoints.length} points</span>
          <button type="button" onclick={finishPolyOrPath} class="cursor-pointer rounded-full bg-brand-crimson-solid px-3 py-1 text-xs font-semibold text-white">
            Finish
          </button>
          <button type="button" onclick={() => setTool('select')} class="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink-primary">
            Cancel
          </button>
        </div>
      {/if}

      <svg
        bind:this={viewport.svgEl}
        role="application"
        aria-label="Interactive campus map editor"
        viewBox={formatViewBox(viewport.viewBox)}
        class={`h-full w-full touch-none select-none ${tool === 'select' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
        onpointerdown={handleCanvasPointerDown}
        onpointermove={handleCanvasPointerMove}
        onpointerup={handleCanvasPointerUp}
        onpointercancel={(e) => {
          dragKind = null;
          viewport.handlePointerEnd(e);
        }}
      >
        <path d={data.perimeterPath} fill="var(--color-canvas-paper)" stroke="var(--color-border-strong)" stroke-width="2.5" />

        <g fill="none" stroke="var(--color-border-strong)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.55">
          {#each stagedPaths as d, idx (idx)}
            {@const activePath = selection?.type === 'path' && selection.group === 'main' && selection.index === idx}
            <path
              {d}
              role="button"
              tabindex="-1"
              aria-label={`Select walkway ${idx + 1}`}
              class={tool === 'select'
                ? activePath
                  ? 'cursor-move'
                  : 'cursor-pointer hover:stroke-brand-crimson'
                : ''}
              stroke={activePath ? 'var(--color-brand-crimson)' : undefined}
              onpointerdown={(e) => {
                if (tool === 'select' && activePath) {
                  beginMoveActiveShape(e);
                }
              }}
              onclick={(e) => {
                if (tool === 'select') {
                  e.stopPropagation();
                  selectPath(idx, 'main');
                }
              }}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') selectPath(idx, 'main');
              }}
            />
          {/each}
          {#if data.showCampus2}
            {#each stagedCampus2Paths as d, idx (`c2-${idx}`)}
              {@const activePath = selection?.type === 'path' && selection.group === 'campus2' && selection.index === idx}
              <path
                {d}
                role="button"
                tabindex="-1"
                aria-label={`Select Campus 2 walkway ${idx + 1}`}
                class={tool === 'select'
                  ? activePath
                    ? 'cursor-move'
                    : 'cursor-pointer hover:stroke-brand-crimson'
                  : ''}
                stroke={activePath ? 'var(--color-brand-crimson)' : undefined}
                onpointerdown={(e) => {
                  if (tool === 'select' && activePath) {
                    beginMoveActiveShape(e);
                  }
                }}
                onclick={(e) => {
                  if (tool === 'select') {
                    e.stopPropagation();
                    selectPath(idx, 'campus2');
                  }
                }}
                onkeydown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') selectPath(idx, 'campus2');
                }}
              />
            {/each}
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
            class={tool === 'select' ? `group ${active ? 'cursor-move' : 'cursor-pointer'}` : ''}
            onpointerdown={(e) => {
              if (tool === 'select' && active) {
                beginMoveActiveShape(e);
              }
            }}
            onclick={(e) => {
              if (tool === 'select') {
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
              class={tool === 'select' ? 'transition-colors group-hover:fill-brand-crimson-wash group-hover:stroke-brand-crimson' : ''}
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
                dragSnapshot = { svgPath: stagedPath, centerX: stagedX, centerY: stagedY };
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

        <!-- Active vertex handles & center pin -->
        {#if editablePath}
          {#each editablePath.points as pt, idx (idx)}
            {@const nextIdx = (idx + 1) % editablePath.points.length}
            {#if editablePath.closed || nextIdx !== 0}
              {@const nextPt = editablePath.points[nextIdx]!}
              <circle
                role="presentation"
                cx={(pt.x + nextPt.x) / 2}
                cy={(pt.y + nextPt.y) / 2}
                r="4"
                fill="var(--color-surface-card)"
                stroke="var(--color-brand-crimson)"
                stroke-width="1.5"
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
              r="5.5"
              fill="#fff"
              stroke="var(--color-brand-crimson)"
              stroke-width="2"
              class="cursor-move"
              onpointerdown={(e) => {
                e.stopPropagation();
                dragKind = 'vertex';
                dragVertexIdx = idx;
                dragSnapshot = { svgPath: stagedPath, centerX: stagedX, centerY: stagedY };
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
            r="6"
            fill="var(--color-brand-gold)"
            stroke="var(--color-ink-primary)"
            stroke-width="1.5"
            class="cursor-move"
            onpointerdown={(e) => {
              e.stopPropagation();
              dragKind = 'center';
              dragSnapshot = { svgPath: stagedPath, centerX: stagedX, centerY: stagedY };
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
            {@const rotX = (pendingBounds.minX + pendingBounds.maxX) / 2}
            {@const rotY = pendingBounds.minY - 22}
            {@const rotDeg = (pendingRotation * 180) / Math.PI}
            <g transform={`rotate(${rotDeg} ${pendingBounds.cx} ${pendingBounds.cy})`}>
              <rect
                x={pendingBounds.minX}
                y={pendingBounds.minY}
                width={pendingBounds.maxX - pendingBounds.minX}
                height={pendingBounds.maxY - pendingBounds.minY}
                fill="none"
                stroke="var(--color-brand-crimson)"
                stroke-width="1"
                stroke-dasharray="4 3"
                class="pointer-events-none"
              />
              <line
                x1={rotX}
                y1={pendingBounds.minY}
                x2={rotX}
                y2={rotY}
                stroke="var(--color-brand-crimson)"
                stroke-width="1"
                class="pointer-events-none"
              />
              <circle
                role="presentation"
                cx={rotX}
                cy={rotY}
                r="4.5"
                fill="#fff"
                stroke="var(--color-brand-crimson)"
                stroke-width="1.5"
                class="cursor-grab active:cursor-grabbing"
                onpointerdown={startPendingRotate}
              />
              {#each pendingCornerRotateZones as z (z.id)}
                <circle
                  role="presentation"
                  cx={z.x}
                  cy={z.y}
                  r="10"
                  fill="transparent"
                  class="cursor-grab active:cursor-grabbing"
                  onpointerdown={startPendingRotate}
                />
              {/each}
              {#each pendingTransformHandles as h (h.id)}
                <rect
                  role="presentation"
                  x={h.x - 4}
                  y={h.y - 4}
                  width="8"
                  height="8"
                  fill="#fff"
                  stroke="var(--color-brand-crimson)"
                  stroke-width="1.5"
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

        {#if (tool === 'polygon' || tool === 'path') && polyPoints.length > 0}
          <path
            d={serializeVertices(cursorPoint ? [...polyPoints, cursorPoint] : polyPoints, false)}
            fill={tool === 'polygon' ? 'var(--color-brand-crimson-wash)' : 'none'}
            fill-opacity="0.4"
            stroke="var(--color-brand-crimson)"
            stroke-width="2"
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
      </svg>
    </section>
  </div>
</div>
