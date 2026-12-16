import { describe, expect, it } from 'vitest';
import Rect from './Rect';

describe('Rect.intersects', () => {
    const cell = new Rect(0, 0, 100, 100);

    it('detects partial overlap from every side', () => {
        expect(cell.intersects(new Rect(50, -20, 20, 40))).toBe(true); // top edge
        expect(cell.intersects(new Rect(50, 90, 20, 40))).toBe(true); // bottom edge
        expect(cell.intersects(new Rect(-10, 50, 20, 20))).toBe(true); // left edge
        expect(cell.intersects(new Rect(90, 50, 20, 20))).toBe(true); // right edge
    });

    it('detects containment both ways', () => {
        expect(cell.intersects(new Rect(10, 10, 10, 10))).toBe(true);
        expect(new Rect(10, 10, 10, 10).intersects(cell)).toBe(true);
    });

    it('treats touching edges and separate rects as not intersecting', () => {
        expect(cell.intersects(new Rect(100, 0, 10, 10))).toBe(false);
        expect(cell.intersects(new Rect(0, 100, 10, 10))).toBe(false);
        expect(cell.intersects(new Rect(200, 200, 10, 10))).toBe(false);
    });
});
