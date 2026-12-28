export interface Layout {
    readonly name: string;
    /** One string per row: 'o' may hold a bubble or stone, '.' is always empty, '#' is always a stone. */
    readonly rows: readonly string[];
}

/** The plain board used by every level before VARIETY_FROM. */
export const CLASSIC: Layout = { name: 'classic', rows: ['ooooo', 'ooooo', 'ooooo', 'ooooo', 'ooooo', 'ooooo'] };

/** From this level on, boards cycle through LAYOUTS. */
export const VARIETY_FROM = 21;

/** Changing these changes published boards: see BOARDS_VERSION in Progress.ts. */
export const LAYOUTS: readonly Layout[] = [
    { name: 'diamond', rows: ['..ooo..', '.ooooo.', 'ooooooo', 'ooooooo', '.ooooo.', '..ooo..'] },
    { name: 'pillars', rows: ['ooooo', 'o#o#o', 'ooooo', 'ooooo', 'o#o#o', 'ooooo'] },
    CLASSIC,
    { name: 'ring', rows: ['oooooo', 'oooooo', 'oo..oo', 'oo..oo', 'oooooo', 'oooooo'] },
    { name: 'hourglass', rows: ['ooooo', 'ooooo', '.ooo.', '.ooo.', 'ooooo', 'ooooo'] },
    { name: 'square', rows: ['oooooo', 'oooooo', 'oooooo', 'oooooo', 'oooooo', 'oooooo'] },
    { name: 'wall', rows: ['ooooo', 'ooooo', 'ooooo', '##o##', 'ooooo', 'ooooo', 'ooooo'] },
    { name: 'cross', rows: ['..oo..', '..oo..', 'oooooo', 'oooooo', '..oo..', '..oo..'] },
];
