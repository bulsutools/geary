import type { ViewBoxRect } from './map-search';

export interface MapPoint {
  x: number;
  y: number;
}

export interface EditablePathData {
  points: MapPoint[];
  closed: boolean;
}

const roundCoord = (n: number): number => Math.round(n * 10) / 10;

/** Convert browser client pointer coordinates into the SVG viewBox coordinate space. */
export function clientPointToSvg(
  svgEl: SVGSVGElement | null,
  clientX: number,
  clientY: number,
): MapPoint | null {
  if (!svgEl) return null;
  const ctm = svgEl.getScreenCTM();
  if (!ctm) return null;
  const pt = svgEl.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const transformed = pt.matrixTransform(ctm.inverse());
  return { x: roundCoord(transformed.x), y: roundCoord(transformed.y) };
}

/**
 * Parse a single-subpath M/L/H/V/Z SVG path into editable vertex points.
 * Returns null for multi-subpath or curved (C/Q/A/S/T) paths.
 */
export function parseEditableVertices(svgPath: string): EditablePathData | null {
  const trimmed = svgPath.trim();
  if (!trimmed) return null;

  const tokens = trimmed.match(/[MmLlHhVvZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g);
  if (!tokens || tokens.length === 0) return null;

  // Reject any unsupported commands present in the original string
  const stripped = trimmed.replace(/[MmLlHhVvZz0-9.,\s+-]/g, '');
  if (stripped.length > 0) return null;

  const points: MapPoint[] = [];
  let closed = false;
  let cmd = '';
  let idx = 0;
  let curX = 0;
  let curY = 0;
  let moveCount = 0;

  const nextNum = (): number | null => {
    const t = tokens[idx];
    if (t === undefined || /^[A-Za-z]$/.test(t)) return null;
    idx += 1;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  while (idx < tokens.length) {
    const token = tokens[idx]!;
    if (/^[A-Za-z]$/.test(token)) {
      cmd = token;
      idx += 1;
      if (cmd === 'Z' || cmd === 'z') {
        closed = true;
        continue;
      }
      if (cmd === 'M' || cmd === 'm') {
        moveCount += 1;
        if (moveCount > 1) return null;
      }
    }

    if (!cmd) return null;

    if (cmd === 'M' || cmd === 'm' || cmd === 'L' || cmd === 'l') {
      const x = nextNum();
      const y = nextNum();
      if (x === null || y === null) return null;
      curX = cmd === 'm' || cmd === 'l' ? curX + x : x;
      curY = cmd === 'm' || cmd === 'l' ? curY + y : y;
      points.push({ x: roundCoord(curX), y: roundCoord(curY) });
      if (cmd === 'M') cmd = 'L';
      if (cmd === 'm') cmd = 'l';
    } else if (cmd === 'H' || cmd === 'h') {
      const x = nextNum();
      if (x === null) return null;
      curX = cmd === 'h' ? curX + x : x;
      points.push({ x: roundCoord(curX), y: roundCoord(curY) });
    } else if (cmd === 'V' || cmd === 'v') {
      const y = nextNum();
      if (y === null) return null;
      curY = cmd === 'v' ? curY + y : y;
      points.push({ x: roundCoord(curX), y: roundCoord(curY) });
    } else {
      return null;
    }
  }

  return points.length >= 2 ? { points, closed } : null;
}

/** Serialize vertex points back into a clean M/L/(Z) SVG path string. */
export function serializeVertices(points: readonly MapPoint[], closed: boolean): string {
  if (points.length === 0) return '';
  const parts = points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${roundCoord(pt.x)} ${roundCoord(pt.y)}`);
  if (closed) parts.push('Z');
  return parts.join(' ');
}

/** Roads clipped at the map bounds must also span the extra space from SVG's
 * xMidYMid meet scaling. Only extend outward-facing ends, and only for display.
 */
export function roadForCanvas(svgPath: string, bounds: ViewBoxRect, aspect: number): string {
  if (!(aspect > 0)) return svgPath;
  const extraX = Math.max(0, (bounds.height * aspect - bounds.width) / 2);
  const extraY = Math.max(0, (bounds.width / aspect - bounds.height) / 2);
  const parsed = parseEditableVertices(svgPath);
  if (!parsed || parsed.closed) return svgPath;
  const { points } = parsed;
  let changed = false;
  for (const index of [0, points.length - 1]) {
    const end = points[index]!;
    const previous = points[index === 0 ? 1 : index - 1]!;
    const dx = end.x - previous.x;
    const dy = end.y - previous.y;
    const exitsX = (dx < 0 && end.x <= bounds.x) || (dx > 0 && end.x >= bounds.x + bounds.width);
    const exitsY = (dy < 0 && end.y <= bounds.y) || (dy > 0 && end.y >= bounds.y + bounds.height);
    if (!exitsX && !exitsY) continue;

    const edgeX = dx < 0 ? bounds.x - extraX : bounds.x + bounds.width + extraX;
    const edgeY = dy < 0 ? bounds.y - extraY : bounds.y + bounds.height + extraY;
    const distance = Math.min(dx ? (edgeX - end.x) / dx : Infinity, dy ? (edgeY - end.y) / dy : Infinity);
    if (distance <= 0) continue;
    points[index] = { x: end.x + dx * distance, y: end.y + dy * distance };
    changed = true;
  }
  return changed ? serializeVertices(points, false) : svgPath;
}

/**
 * Parse one or more closed M/L/H/V/Z SVG subpaths (e.g. buildings with courtyard holes).
 * Returns null for open or curved (C/Q/A/S/T) paths.
 */
export function parseMultiSubpathPolygons(svgPath: string): MapPoint[][] | null {
  const trimmed = svgPath.trim();
  if (!trimmed || trimmed.replace(/[MmLlHhVvZz0-9.,\s+-]/g, '').length > 0) return null;
  const parts = trimmed.split(/(?=[Mm])/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const rings: MapPoint[][] = [];
  for (const part of parts) {
    const parsed = parseEditableVertices(part);
    if (!parsed || !parsed.closed || parsed.points.length < 3) return null;
    rings.push(parsed.points);
  }
  return rings;
}

/** Serialize one or more closed polygon rings into a single M/L/Z SVG path string. */
export function serializeMultiSubpathPolygons(rings: readonly (readonly MapPoint[])[]): string {
  return rings.map((ring) => serializeVertices(ring, true)).filter(Boolean).join(' ');
}

/** Estimate the orientation angle (radians, wrapped to (-pi/4, pi/4]) of a polygon's longest edge. */
export function estimateDominantAngle(points: readonly MapPoint[]): number {
  if (points.length < 2) return 0;
  let bestLen = -1;
  let bestAngle = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    if (len > bestLen) {
      bestLen = len;
      bestAngle = Math.atan2(dy, dx);
    }
  }
  const quarterTurn = Math.PI / 2;
  while (bestAngle > Math.PI / 4) bestAngle -= quarterTurn;
  while (bestAngle <= -Math.PI / 4) bestAngle += quarterTurn;
  return Math.abs(bestAngle) < 0.01 ? 0 : bestAngle;
}

/** Build a closed rectangular SVG path from two corner points. */
export function rectToSvgPath(x1: number, y1: number, x2: number, y2: number): string {
  const minX = roundCoord(Math.min(x1, x2));
  const maxX = roundCoord(Math.max(x1, x2));
  const minY = roundCoord(Math.min(y1, y2));
  const maxY = roundCoord(Math.max(y1, y2));
  return `M ${minX} ${minY} L ${maxX} ${minY} L ${maxX} ${maxY} L ${minX} ${maxY} Z`;
}

/** Compute the bounding-box center point for a list of vertices. */
export function computeCentroid(points: readonly MapPoint[]): MapPoint {
  if (points.length === 0) return { x: 0, y: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  return {
    x: roundCoord((minX + maxX) / 2),
    y: roundCoord((minY + maxY) / 2),
  };
}

/**
 * Translate any SVG path string (including multi-subpath and curved paths) by (dx, dy).
 */
export function translateSvgPath(svgPath: string, dx: number, dy: number): string {
  const tokens = svgPath.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g);
  if (!tokens) return svgPath;

  const out: string[] = [];
  let cmd = '';
  let idx = 0;
  let isFirstMove = true;

  const readNum = (): number | null => {
    const t = tokens[idx];
    if (t === undefined || /^[A-Za-z]$/.test(t)) return null;
    idx += 1;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  while (idx < tokens.length) {
    const token = tokens[idx]!;
    if (/^[A-Za-z]$/.test(token)) {
      cmd = token;
      idx += 1;
      out.push(cmd);
      if (cmd === 'Z' || cmd === 'z') continue;
    }

    if (cmd === 'M' || cmd === 'm' || cmd === 'L' || cmd === 'l' || cmd === 'T' || cmd === 't') {
      const x = readNum();
      const y = readNum();
      if (x === null || y === null) break;
      const shift = cmd === 'M' || cmd === 'L' || cmd === 'T' || (cmd === 'm' && isFirstMove);
      isFirstMove = false;
      out.push(String(shift ? roundCoord(x + dx) : roundCoord(x)), String(shift ? roundCoord(y + dy) : roundCoord(y)));
      if (cmd === 'M') cmd = 'L';
      if (cmd === 'm') cmd = 'l';
    } else if (cmd === 'H' || cmd === 'h') {
      const x = readNum();
      if (x === null) break;
      out.push(String(cmd === 'H' ? roundCoord(x + dx) : roundCoord(x)));
    } else if (cmd === 'V' || cmd === 'v') {
      const y = readNum();
      if (y === null) break;
      out.push(String(cmd === 'V' ? roundCoord(y + dy) : roundCoord(y)));
    } else if (cmd === 'C' || cmd === 'c') {
      const coords = [readNum(), readNum(), readNum(), readNum(), readNum(), readNum()];
      if (coords.some((c) => c === null)) break;
      for (let i = 0; i < 6; i += 2) {
        const x = coords[i]!;
        const y = coords[i + 1]!;
        out.push(
          String(cmd === 'C' ? roundCoord(x + dx) : roundCoord(x)),
          String(cmd === 'C' ? roundCoord(y + dy) : roundCoord(y)),
        );
      }
    } else if (cmd === 'S' || cmd === 's' || cmd === 'Q' || cmd === 'q') {
      const coords = [readNum(), readNum(), readNum(), readNum()];
      if (coords.some((c) => c === null)) break;
      const abs = cmd === 'S' || cmd === 'Q';
      for (let i = 0; i < 4; i += 2) {
        out.push(
          String(abs ? roundCoord(coords[i]! + dx) : roundCoord(coords[i]!)),
          String(abs ? roundCoord(coords[i + 1]! + dy) : roundCoord(coords[i + 1]!)),
        );
      }
    } else if (cmd === 'A' || cmd === 'a') {
      const nums = [readNum(), readNum(), readNum(), readNum(), readNum(), readNum(), readNum()];
      if (nums.some((c) => c === null)) break;
      out.push(
        String(nums[0]),
        String(nums[1]),
        String(nums[2]),
        String(nums[3]),
        String(nums[4]),
        String(cmd === 'A' ? roundCoord(nums[5]! + dx) : roundCoord(nums[5]!)),
        String(cmd === 'A' ? roundCoord(nums[6]! + dy) : roundCoord(nums[6]!)),
      );
    } else {
      break;
    }
  }

  return out.join(' ');
}
