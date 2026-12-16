import { BubbleType, hitsToPop } from './BubbleType';

export type Cell = BubbleType | null;

/** A grid of bubbles. Cells are addressed by (col, row) with (0, 0) top-left. */
export class Board {

    private readonly cells: Cell[];

    constructor(public readonly cols: number, public readonly rows: number, cells?: Cell[]) {
        this.cells = cells ? [...cells] : new Array<Cell>(cols * rows).fill(null);
        if (this.cells.length !== cols * rows) {
            throw new Error(`Expected ${cols * rows} cells, got ${this.cells.length}`);
        }
    }

    /**
     * Builds a board from text rows, one character per cell:
     * '.' empty, 'b' blue, 'y' yellow, 'g' green, 'r' red.
     */
    static parse(...rows: string[]): Board {
        const cols = rows[0]?.length ?? 0;
        const map: Record<string, Cell> = {
            '.': null, b: BubbleType.Blue, y: BubbleType.Yellow, g: BubbleType.Green, r: BubbleType.Red,
        };
        const cells = rows.flatMap((row, y) => {
            if (row.length !== cols) throw new Error(`Row ${y} has ${row.length} cells, expected ${cols}`);
            return [...row].map(ch => {
                if (!(ch in map)) throw new Error(`Unknown cell '${ch}'`);
                return map[ch];
            });
        });
        return new Board(cols, rows.length, cells);
    }

    toString(): string {
        const chars = ['b', 'y', 'g', 'r'];
        const lines: string[] = [];
        for (let y = 0; y < this.rows; y++) {
            let line = '';
            for (let x = 0; x < this.cols; x++) {
                const cell = this.get(x, y);
                line += cell === null ? '.' : chars[cell];
            }
            lines.push(line);
        }
        return lines.join('\n');
    }

    inBounds(col: number, row: number) {
        return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
    }

    get(col: number, row: number): Cell {
        if (!this.inBounds(col, row)) throw new RangeError(`(${col}, ${row}) is off the board`);
        return this.cells[row * this.cols + col];
    }

    set(col: number, row: number, type: Cell) {
        if (!this.inBounds(col, row)) throw new RangeError(`(${col}, ${row}) is off the board`);
        this.cells[row * this.cols + col] = type;
    }

    clone() {
        return new Board(this.cols, this.rows, this.cells);
    }

    count() {
        return this.cells.filter(c => c !== null).length;
    }

    isEmpty() {
        return this.cells.every(c => c === null);
    }

    /** Total hits needed to pop every bubble one by one, ignoring chain reactions. */
    totalHitsToClear() {
        return this.cells.reduce((sum: number, c) => sum + (c === null ? 0 : hitsToPop(c)), 0);
    }

    /** Coordinates of every occupied cell, row by row. */
    occupied(): Array<[col: number, row: number]> {
        const result: Array<[number, number]> = [];
        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                if (this.get(x, y) !== null) result.push([x, y]);
            }
        }
        return result;
    }
}
