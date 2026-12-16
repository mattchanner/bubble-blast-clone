import { describe, expect, it } from 'vitest';
import { BubbleType, hitsToPop, nextType } from './BubbleType';

describe('BubbleType', () => {
    it('grows Blue → Yellow → Green → Red, then pops', () => {
        expect(nextType(BubbleType.Blue)).toBe(BubbleType.Yellow);
        expect(nextType(BubbleType.Yellow)).toBe(BubbleType.Green);
        expect(nextType(BubbleType.Green)).toBe(BubbleType.Red);
        expect(nextType(BubbleType.Red)).toBeNull();
    });

    it('counts hits to pop', () => {
        expect(hitsToPop(BubbleType.Red)).toBe(1);
        expect(hitsToPop(BubbleType.Blue)).toBe(4);
    });
});
