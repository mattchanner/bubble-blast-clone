import { Bubble } from '../model/Board';
import { getSize } from '../model/BubbleType';
import { GameSession } from '../model/GameSession';
import { previewShots } from '../model/Preview';
import { BulletTrack, SimEvent } from '../model/Simulation';
import { Tap } from '../model/Solver';
import { BubbleSprite } from './BubbleSprite';
import { BulletSprite } from './BulletSprite';
import { bubbleColour, createDefs, STONE_GRADIENT } from './Defs';
import { CellHighlight, ChainBanner, Effects } from './Effects';
import { Sound } from './Sound';
import { svgEl } from './svg';

/** Size of one board cell in SVG units. */
export const CELL = 120;

/** How long a bullet takes to cross one cell. */
const STEP_MS = 130;

/** Longest frame we simulate, so a background tab does not jump ahead on return. */
const MAX_FRAME_MS = 50;

/** Pause after the last pop before reporting the result, so the effects can play. */
const FINISH_DELAY_MS = 650;

/** On touch screens, holding a bubble this long previews its bullets instead of tapping it. */
const HOLD_MS = 350;

export interface RendererCallbacks {
    /** The session changed (taps, chains, status, or whether a chain is still playing). */
    onChange(): void;
    /** The level was won or lost and the animations have finished. */
    onFinished(): void;
}

interface Press {
    pointerId: number;
    col: number;
    row: number;
    timer: number;
    previewing: boolean;
}

/**
 * Draws a GameSession into an SVG and plays it in real time.
 * Each simulation step is shown as bullets gliding one cell; what they hit
 * is applied when they arrive.
 */
export class GameRenderer {

    private readonly svg: SVGSVGElement;
    private readonly bubbleLayer: SVGGElement;
    private readonly previewLayer: SVGGElement;
    private readonly bulletLayer: SVGGElement;
    private readonly effects: Effects;
    private readonly chainBanner: ChainBanner;
    private readonly highlight: CellHighlight;

    private readonly bubbles = new Map<string, BubbleSprite>();
    private readonly bullets = new Map<number, BulletSprite>();

    private tracks: BulletTrack[] = [];
    private pendingEvents: SimEvent[] = [];
    private stepElapsed = 0;
    private chainShown = 0;

    private frameHandle = 0;
    private lastFrame = 0;
    private now = 0;
    private finishAt: number | null = null;
    private finished = false;

    private press: Press | null = null;
    private previewCell: string | null = null;

    constructor(
        container: HTMLElement,
        private readonly session: GameSession,
        private readonly sound: Sound,
        private readonly callbacks: RendererCallbacks,
    ) {
        const board = session.simulation.board;
        const { cols, rows } = board;
        this.svg = svgEl('svg', {
            viewBox: `0 0 ${cols * CELL} ${rows * CELL}`,
            class: 'board',
            role: 'img',
            'aria-label': 'Game board',
        });
        createDefs(this.svg);

        svgEl('rect', { x: 2, y: 2, width: cols * CELL - 4, height: rows * CELL - 4, rx: 24, class: 'board-background' }, this.svg);
        const grid = svgEl('g', { class: 'board-grid' }, this.svg);
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                svgEl('rect', { x: x * CELL + 6, y: y * CELL + 6, width: CELL - 12, height: CELL - 12, rx: 18 }, grid);
            }
        }

        // Stones never change, so they are drawn once.
        const stones = svgEl('g', { class: 'stones' }, this.svg);
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                if (board.get(x, y)?.kind === 'block') this.drawStone(stones, x, y);
            }
        }

        this.previewLayer = svgEl('g', { class: 'preview', 'pointer-events': 'none' }, this.svg);
        this.bubbleLayer = svgEl('g', {}, this.svg);
        this.bulletLayer = svgEl('g', {}, this.svg);
        const overlay = svgEl('g', { 'pointer-events': 'none' }, this.svg);
        this.highlight = new CellHighlight(overlay, CELL * 0.46);
        this.effects = new Effects(overlay);
        this.chainBanner = new ChainBanner(overlay, (cols * CELL) / 2, CELL / 2);

        this.createBubbles();

        this.svg.addEventListener('pointerdown', this.handlePointerDown);
        this.svg.addEventListener('pointerup', this.handlePointerUp);
        this.svg.addEventListener('pointercancel', this.handlePointerCancel);
        this.svg.addEventListener('pointermove', this.handlePointerMove);
        this.svg.addEventListener('pointerleave', this.handlePointerLeave);
        this.svg.addEventListener('contextmenu', this.preventDefault);
        container.appendChild(this.svg);

        this.frameHandle = requestAnimationFrame(this.frame);
    }

    destroy() {
        cancelAnimationFrame(this.frameHandle);
        this.cancelPress();
        this.svg.removeEventListener('pointerdown', this.handlePointerDown);
        this.svg.removeEventListener('pointerup', this.handlePointerUp);
        this.svg.removeEventListener('pointercancel', this.handlePointerCancel);
        this.svg.removeEventListener('pointermove', this.handlePointerMove);
        this.svg.removeEventListener('pointerleave', this.handlePointerLeave);
        this.svg.removeEventListener('contextmenu', this.preventDefault);
        this.effects.clear();
        this.svg.remove();
    }

    /** True while a chain reaction is still being animated. */
    isBusy() {
        return this.tracks.length > 0;
    }

    /** Marks a cell for the player to tap, until their next tap. */
    showHint(tap: Tap) {
        const [cx, cy] = this.centre(tap[0], tap[1]);
        this.highlight.show(cx, cy, this.now);
    }

    /** Redraws the board from the session after it was changed outside a tap (undo). */
    sync() {
        for (const sprite of this.bubbles.values()) sprite.destroy();
        this.bubbles.clear();
        for (const sprite of this.bullets.values()) sprite.destroy();
        this.bullets.clear();
        this.tracks = [];
        this.pendingEvents = [];
        this.finishAt = null;
        this.finished = false;
        this.highlight.hide();
        this.clearPreview();
        this.createBubbles();
        this.callbacks.onChange();
    }

    private createBubbles() {
        const board = this.session.simulation.board;
        for (const [col, row] of board.occupied()) {
            const [cx, cy] = this.centre(col, row);
            const sprite = new BubbleSprite(this.bubbleLayer, cx, cy, board.bubbleAt(col, row)!, row * board.cols + col);
            this.bubbles.set(key(col, row), sprite);
        }
    }

    private drawStone(parent: SVGGElement, col: number, row: number) {
        const [cx, cy] = this.centre(col, row);
        const g = svgEl('g', { transform: `translate(${cx} ${cy})` }, parent);
        svgEl('path', {
            d: 'M -38 -14 L -22 -38 L 16 -40 L 40 -16 L 36 24 L 12 40 L -26 38 L -42 14 Z',
            fill: `url(#${STONE_GRADIENT})`,
            stroke: '#2e323b',
            'stroke-width': 5,
            'stroke-linejoin': 'round',
        }, g);
        svgEl('path', { d: 'M -20 -22 L -4 -8 M 10 8 L 22 20 L 26 4', class: 'stone-lines' }, g);
    }

    // --- Input -------------------------------------------------------------------------

    private readonly preventDefault = (event: Event) => event.preventDefault();

    private readonly handlePointerDown = (event: PointerEvent) => {
        event.preventDefault();
        const cell = this.cellAt(event.clientX, event.clientY);
        if (!cell) return;

        // A mouse can hover to preview, so it taps straight away.
        if (event.pointerType === 'mouse') {
            this.tapCell(cell[0], cell[1]);
            return;
        }

        // Touch and pen tap on release; holding previews the bubble's bullets instead.
        this.cancelPress();
        const press: Press = {
            pointerId: event.pointerId,
            col: cell[0],
            row: cell[1],
            previewing: false,
            timer: window.setTimeout(() => {
                press.previewing = true;
                this.showPreview(press.col, press.row);
            }, HOLD_MS),
        };
        this.press = press;
    };

    private readonly handlePointerUp = (event: PointerEvent) => {
        const press = this.press;
        if (!press || press.pointerId !== event.pointerId) return;
        this.cancelPress();
        if (press.previewing) return;
        const cell = this.cellAt(event.clientX, event.clientY);
        if (cell && cell[0] === press.col && cell[1] === press.row) this.tapCell(press.col, press.row);
    };

    private readonly handlePointerCancel = () => {
        this.cancelPress();
    };

    private readonly handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        const cell = this.cellAt(event.clientX, event.clientY);
        if (cell) this.showPreview(cell[0], cell[1]);
        else this.clearPreview();
    };

    private readonly handlePointerLeave = (event: PointerEvent) => {
        if (event.pointerType === 'mouse') this.clearPreview();
    };

    private cancelPress() {
        if (!this.press) return;
        window.clearTimeout(this.press.timer);
        if (this.press.previewing) this.clearPreview();
        this.press = null;
    }

    private tapCell(col: number, row: number) {
        // The model settles as soon as its last step runs, but that step is still being animated.
        if (this.isBusy() || !this.session.canTap(col, row)) return;

        this.sound.unlock();
        const result = this.session.tap(col, row);
        if (!result) return;

        this.highlight.hide();
        this.clearPreview();
        this.chainShown = 0;
        this.applyEvent(result);
        if (!this.session.simulation.isSettled()) {
            this.stepElapsed = 0;
            this.startStep();
        }
        this.afterChange();
    }

    // --- Bullet preview ----------------------------------------------------------------

    private showPreview(col: number, row: number) {
        const id = key(col, row);
        if (this.previewCell === id) return;
        this.clearPreview();
        if (this.isBusy() || this.session.status !== 'playing') return;

        const shots = previewShots(this.session.simulation.board, col, row);
        if (shots.length === 0) return;
        this.previewCell = id;
        for (const shot of shots) {
            for (const [x, y] of shot.path) {
                const [cx, cy] = this.centre(x, y);
                svgEl('circle', { cx, cy, r: 9, class: 'preview-dot' }, this.previewLayer);
            }
            if (shot.hit) {
                const [cx, cy] = this.centre(shot.hit[0], shot.hit[1]);
                svgEl('circle', { cx, cy, r: CELL * 0.42, class: 'preview-target' }, this.previewLayer);
            }
        }
    }

    private clearPreview() {
        this.previewCell = null;
        this.previewLayer.replaceChildren();
    }

    // --- Animation ---------------------------------------------------------------------

    private readonly frame = (time: number) => {
        const dt = this.lastFrame === 0 ? 0 : Math.min(time - this.lastFrame, MAX_FRAME_MS);
        this.lastFrame = time;
        this.now += dt;

        if (this.tracks.length > 0) {
            this.stepElapsed += dt;
            while (this.tracks.length > 0 && this.stepElapsed >= STEP_MS) {
                this.stepElapsed -= STEP_MS;
                this.finishStep();
            }
            this.positionBullets(this.stepElapsed / STEP_MS);
        }

        for (const sprite of this.bubbles.values()) sprite.update(this.now, dt);
        this.effects.update(this.now, dt);
        this.chainBanner.update(this.now);
        this.highlight.update(this.now);
        this.svg.classList.toggle('busy', this.isBusy() || this.session.status !== 'playing');

        if (this.finishAt !== null && this.now >= this.finishAt && !this.finished) {
            this.finished = true;
            if (this.session.status === 'won') this.sound.win();
            else this.sound.lose();
            this.callbacks.onFinished();
        }

        this.frameHandle = requestAnimationFrame(this.frame);
    };

    private startStep() {
        const { tracks, events } = this.session.step();
        this.tracks = tracks;
        this.pendingEvents = events;
        const wrapping = new Set(this.session.simulation.getBullets().filter(b => b.wrap).map(b => b.id));
        for (const track of tracks) {
            if (!this.bullets.has(track.id)) {
                this.bullets.set(track.id, new BulletSprite(this.bulletLayer, track.direction, wrapping.has(track.id)));
            }
        }
        this.positionBullets(0);
    }

    /** Bullets have arrived: apply their hits, then start the next step. */
    private finishStep() {
        for (const track of this.tracks) {
            if (track.ended) {
                this.bullets.get(track.id)?.destroy();
                this.bullets.delete(track.id);
            }
        }
        for (const event of this.pendingEvents) this.applyEvent(event);
        this.tracks = [];
        this.pendingEvents = [];

        if (!this.session.simulation.isSettled()) this.startStep();
        this.afterChange();
    }

    private positionBullets(fraction: number) {
        for (const track of this.tracks) {
            const [fx, fy] = this.centre(track.fromCol, track.fromRow);
            const [tx, ty] = this.centre(track.toCol, track.toRow);
            this.bullets.get(track.id)?.moveTo(fx + (tx - fx) * fraction, fy + (ty - fy) * fraction);
        }
    }

    private applyEvent(event: SimEvent) {
        const [cx, cy] = this.centre(event.col, event.row);

        if (event.kind === 'block') {
            this.effects.spark(cx, cy, this.now);
            this.sound.thud();
            return;
        }

        const sprite = this.bubbles.get(key(event.col, event.row));
        if (!sprite) return;

        if (event.kind === 'crack' || event.kind === 'grow') {
            // The state this event left the bubble in (a cell can take more than one hit in a step).
            const shown: Bubble = event.kind === 'crack'
                ? { ...sprite.getCell(), stage: event.stage, cracked: true }
                : { ...sprite.getCell(), stage: event.to, cracked: false };
            sprite.setCell(shown, this.now);
            if (event.kind === 'crack') {
                this.effects.crack(cx, cy, getSize(event.stage) / 2 + 7, this.now);
                this.sound.crack();
            } else {
                this.sound.grow(event.to);
            }
            return;
        }

        const type = sprite.getType();
        sprite.destroy();
        this.bubbles.delete(key(event.col, event.row));
        this.effects.pop(cx, cy, bubbleColour(type), getSize(type) / 2, this.now);
        this.sound.pop(this.chainShown);
        this.chainShown++;
        if (this.chainShown >= 2) this.chainBanner.show(this.chainShown, this.now);
    }

    private afterChange() {
        this.callbacks.onChange();
        if (this.session.status !== 'playing' && this.tracks.length === 0 && this.finishAt === null) {
            this.finishAt = this.now + FINISH_DELAY_MS;
        }
    }

    private centre(col: number, row: number): [number, number] {
        return [col * CELL + CELL / 2, row * CELL + CELL / 2];
    }

    private cellAt(clientX: number, clientY: number): [number, number] | null {
        const matrix = this.svg.getScreenCTM();
        if (!matrix) return null;
        const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
        const col = Math.floor(point.x / CELL);
        const row = Math.floor(point.y / CELL);
        return this.session.simulation.board.inBounds(col, row) ? [col, row] : null;
    }
}

function key(col: number, row: number) {
    return `${col},${row}`;
}
