/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import {
  computeCentroid,
  parseEditableVertices,
  rectToSvgPath,
  serializeVertices,
  translateSvgPath,
} from '../../src/lib/map-editor';

describe('Campus Map graphical editor geometry helpers', () => {
  test('parses and serializes closed M/L/Z polygons and H/V commands', () => {
    const parsed = parseEditableVertices('M 10 20 L 110 20 V 80 H 10 Z');
    expect(parsed).toEqual({
      closed: true,
      points: [
        { x: 10, y: 20 },
        { x: 110, y: 20 },
        { x: 110, y: 80 },
        { x: 10, y: 80 },
      ],
    });
    expect(serializeVertices(parsed!.points, parsed!.closed)).toBe(
      'M 10 20 L 110 20 L 110 80 L 10 80 Z',
    );
  });

  test('parses open polylines and relative offsets', () => {
    const parsed = parseEditableVertices('M 100 200 l 50 0 l 0 40');
    expect(parsed).toEqual({
      closed: false,
      points: [
        { x: 100, y: 200 },
        { x: 150, y: 200 },
        { x: 150, y: 240 },
      ],
    });
  });

  test('returns null for curved or multi-subpath SVG paths', () => {
    expect(parseEditableVertices('M 0 0 C 10 10 20 20 30 30')).toBeNull();
    expect(parseEditableVertices('M 0 0 L 10 10 Z M 20 20 L 30 30 Z')).toBeNull();
  });

  test('builds rectangle SVG paths and computes centroids accurately', () => {
    const rect = rectToSvgPath(200, 300, 100, 150);
    expect(rect).toBe('M 100 150 L 200 150 L 200 300 L 100 300 Z');
    const parsed = parseEditableVertices(rect)!;
    expect(computeCentroid(parsed.points)).toEqual({ x: 150, y: 225 });
  });

  test('translates multi-subpath courtyard SVG paths accurately', () => {
    const multi = 'M 10 20 L 30 20 L 30 40 Z M 15 25 L 25 25 L 25 35 Z';
    expect(translateSvgPath(multi, 5, -10)).toBe(
      'M 15 10 L 35 10 L 35 30 Z M 20 15 L 30 15 L 30 25 Z',
    );
  });
});
