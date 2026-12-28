/** C D E G A: any run of these notes sounds right together. */
const PENTATONIC = [0, 2, 4, 7, 9];
const C5 = 523.25;
const HIGHEST = 14;

/** Semitones above middle pitch for the nth note of the scale. */
export function scaleStep(n: number): number {
    return PENTATONIC[n % PENTATONIC.length] + 12 * Math.floor(n / PENTATONIC.length);
}

/** Frequency for the nth pop in a chain, climbing the scale. */
export function chainNote(index: number): number {
    return C5 * 2 ** (scaleStep(Math.min(index, HIGHEST)) / 12);
}
