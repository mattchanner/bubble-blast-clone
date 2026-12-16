import { BubbleType } from './BubbleType';

/** A behaviour some bubbles have on top of their stage. */
export enum Special {
    None = 'none',
    /** Takes two hits per stage: the first cracks its shell. */
    Tough = 'tough',
    /** Fires its bullets diagonally when it pops. */
    Diagonal = 'diagonal',
    /** Its bullets wrap around the edges of the board. */
    Wrap = 'wrap',
}

export interface Bubble {
    readonly kind: 'bubble';
    readonly stage: BubbleType;
    readonly special: Special;
    /** Tough bubbles only: the shell has taken its first hit for this stage. */
    readonly cracked: boolean;
}

/** A stone: stops bullets, cannot be tapped and never needs clearing. */
export interface Block {
    readonly kind: 'block';
}

export type Cell = Bubble | Block | null;

export const BLOCK: Block = Object.freeze({ kind: 'block' });

export function bubble(stage: BubbleType, special = Special.None, cracked = false): Bubble {
    return { kind: 'bubble', stage, special, cracked: special === Special.Tough && cracked };
}

export function isBubble(cell: Cell): cell is Bubble {
    return cell !== null && cell.kind === 'bubble';
}

/** Hits (taps or bullets) needed to pop this bubble. */
export function hitsToClear(cell: Bubble): number {
    const stages = BubbleType.Red - cell.stage + 1;
    if (cell.special !== Special.Tough) return stages;
    return stages * 2 - (cell.cracked ? 1 : 0);
}

const STAGE_CHARS = ['b', 'y', 'g', 'r'];
const MODIFIERS: Record<string, [Special, boolean]> = {
    t: [Special.Tough, false],
    T: [Special.Tough, true],
    x: [Special.Diagonal, false],
    w: [Special.Wrap, false],
};

/** One cell as text: '.', '#', or a stage letter plus an optional modifier (t, T, x, w). */
export function cellToken(cell: Cell): string {
    if (cell === null) return '.';
    if (cell.kind === 'block') return '#';
    const stage = STAGE_CHARS[cell.stage];
    switch (cell.special) {
        case Special.Tough: return stage + (cell.cracked ? 'T' : 't');
        case Special.Diagonal: return stage + 'x';
        case Special.Wrap: return stage + 'w';
        default: return stage;
    }
}

function parseRow(row: string): Cell[] {
    const cells: Cell[] = [];
    const text = row.replace(/\s+/g, '');
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '.') { cells.push(null); continue; }
        if (ch === '#') { cells.push(BLOCK); continue; }
        const stage = STAGE_CHARS.indexOf(ch);
        if (stage < 0) throw new Error(`Unknown cell '${ch}' in "${row}"`);
        const modifier = MODIFIERS[text[i + 1]];
        if (modifier) i++;
        cells.push(bubble(stage, modifier?.[0] ?? Special.None, modifier?.[1] ?? false));
    }
    return cells;
}

/** A grid of cells, addressed by (col, row) with (0, 0) top-left. Cell objects are never mutated. */
export class Board {

    private readonly cells: Cell[];

    constructor(public readonly cols: number, public readonly rows: number, cells?: Cell[]) {
        this.cells = cells ? [...cells] : new Array<Cell>(cols * rows).fill(null);
        if (this.cells.length !== cols * rows) {
            throw new Error(`Expected ${cols * rows} cells, got ${this.cells.length}`);
        }
    }

    /**
     * Builds a board from text rows. Each cell is '.' (empty), '#' (stone), or a stage
     * letter b/y/g/r, optionally followed by t (tough), T (tough, cracked), x (diagonal)
     * or w (wrap). Whitespace is ignored.
     */
    static parse(...rows: string[]): Board {
        const parsed = rows.map(parseRow);
        const cols = parsed[0]?.length ?? 0;
        parsed.forEach((row, y) => {
            if (row.length !== cols) throw new Error(`Row ${y} has ${row.length} cells, expected ${cols}`);
        });
        return new Board(cols, rows.length, parsed.flat());
    }

    toString(): string {
        const lines: string[] = [];
        for (let y = 0; y < this.rows; y++) {
            let line = '';
            for (let x = 0; x < this.cols; x++) line += cellToken(this.get(x, y));
            lines.push(line);
        }
        return lines.join('\n');
    }

    /** Compact identity of the board's state, for deduplicating search states. */
    key(): string {
        return this.cells.map(cellToken).join('');
    }

    inBounds(col: number, row: number) {
        return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
    }

    get(col: number, row: number): Cell {
        if (!this.inBounds(col, row)) throw new RangeError(`(${col}, ${row}) is off the board`);
        return this.cells[row * this.cols + col];
    }

    /** The bubble at a cell, or null for empty cells and stones. */
    bubbleAt(col: number, row: number): Bubble | null {
        const cell = this.get(col, row);
        return isBubble(cell) ? cell : null;
    }

    set(col: number, row: number, cell: Cell) {
        if (!this.inBounds(col, row)) throw new RangeError(`(${col}, ${row}) is off the board`);
        this.cells[row * this.cols + col] = cell;
    }

    clone() {
        return new Board(this.cols, this.rows, this.cells);
    }

    /** Number of bubbles (stones do not count). */
    count() {
        return this.cells.filter(isBubble).length;
    }

    /** True when no bubbles are left. Stones may remain. */
    isEmpty() {
        return !this.cells.some(isBubble);
    }

    /** Total hits needed to pop every bubble one by one, ignoring chain reactions. */
    totalHitsToClear() {
        return this.cells.reduce((sum: number, c) => sum + (isBubble(c) ? hitsToClear(c) : 0), 0);
    }

    /** Coordinates of every bubble, row by row. */
    occupied(): Array<[col: number, row: number]> {
        const result: Array<[number, number]> = [];
        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                if (isBubble(this.get(x, y))) result.push([x, y]);
            }
        }
        return result;
    }

    /** The stones and special bubbles on the board. */
    features(): Set<Feature> {
        const found = new Set<Feature>();
        for (const cell of this.cells) {
            if (cell === null) continue;
            if (cell.kind === 'block') found.add('block');
            else if (cell.special !== Special.None) found.add(cell.special);
        }
        return found;
    }
}

/** Board elements that are introduced to the player as they first appear. */
export type Feature = 'block' | Special.Tough | Special.Diagonal | Special.Wrap;
