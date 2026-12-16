import { getSize } from '../model/BubbleType';
import { GameSession } from '../model/GameSession';
import { BulletTrack, SimEvent } from '../model/Simulation';
import { BubbleSprite } from './BubbleSprite';
import { BulletSprite } from './BulletSprite';
import { bubbleColour, createDefs } from './Defs';
import { ChainBanner, Effects } from './Effects';
import { Sound } from './Sound';
import { svgEl } from './svg';

/** Size of one board cell in SVG units. */
export const CELL = 120;

/** How long a bullet takes to cross one cell. */
const STEP_MS = 75;

/** Longest frame we simulate, so a background tab does not jump ahead on return. */
const MAX_FRAME_MS = 50;

/** Pause after the last pop before reporting the result, so the effects can play. */
const FINISH_DELAY_MS = 650;

export interface RendererCallbacks {
    /** The session changed (taps, chains or status). */
    onChange(): void;
    /** The level was won or lost and the animations have finished. */
    onFinished(): void;
}

/**
 * Draws a GameSession into an SVG and plays it in real time.
 * Each simulation step is shown as bullets gliding one cell; what they hit
 * is applied when they arrive.
 */
export class GameRenderer {

    private readonly svg: SVGSVGElement;
    private readonly bubbleLayer: SVGGElement;
    private readonly bulletLayer: SVGGElement;
    private readonly effects: Effects;
    private readonly chainBanner: ChainBanner;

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

    constructor(
        container: HTMLElement,
        private readonly session: GameSession,
        private readonly sound: Sound,
        private readonly callbacks: RendererCallbacks,
    ) {
        const { cols, rows } = session.simulation.board;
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

        this.bubbleLayer = svgEl('g', {}, this.svg);
        this.bulletLayer = svgEl('g', {}, this.svg);
        const overlay = svgEl('g', { 'pointer-events': 'none' }, this.svg);
        this.effects = new Effects(overlay);
        this.chainBanner = new ChainBanner(overlay, (cols * CELL) / 2, CELL / 2);

        for (const [col, row] of session.simulation.board.occupied()) {
            const [cx, cy] = this.centre(col, row);
            const sprite = new BubbleSprite(this.bubbleLayer, cx, cy, session.simulation.board.get(col, row)!, row * cols + col);
            this.bubbles.set(key(col, row), sprite);
        }

        this.svg.addEventListener('pointerdown', this.handlePointer);
        container.appendChild(this.svg);

        this.frameHandle = requestAnimationFrame(this.frame);
    }

    destroy() {
        cancelAnimationFrame(this.frameHandle);
        this.svg.removeEventListener('pointerdown', this.handlePointer);
        this.effects.clear();
        this.svg.remove();
    }

    private readonly handlePointer = (event: PointerEvent) => {
        event.preventDefault();
        const cell = this.cellAt(event.clientX, event.clientY);
        if (!cell) return;
        const [col, row] = cell;
        // The model settles as soon as its last step runs, but that step is still being animated.
        if (this.isAnimatingStep() || !this.session.canTap(col, row)) return;

        this.sound.unlock();
        const result = this.session.tap(col, row);
        if (!result) return;

        this.chainShown = 0;
        this.applyEvent(result);
        if (!this.session.simulation.isSettled()) {
            this.stepElapsed = 0;
            this.startStep();
        }
        this.afterChange();
    };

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
        this.svg.classList.toggle('busy', this.isAnimatingStep() || this.session.status !== 'playing');

        if (this.finishAt !== null && this.now >= this.finishAt && !this.finished) {
            this.finished = true;
            if (this.session.status === 'won') this.sound.win();
            else this.sound.lose();
            this.callbacks.onFinished();
        }

        this.frameHandle = requestAnimationFrame(this.frame);
    };

    private isAnimatingStep() {
        return this.tracks.length > 0;
    }

    private startStep() {
        const { tracks, events } = this.session.step();
        this.tracks = tracks;
        this.pendingEvents = events;
        for (const track of tracks) {
            if (!this.bullets.has(track.id)) {
                this.bullets.set(track.id, new BulletSprite(this.bulletLayer, track.direction));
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
        const sprite = this.bubbles.get(key(event.col, event.row));
        if (!sprite) return;
        const [cx, cy] = this.centre(event.col, event.row);

        if (event.kind === 'grow') {
            sprite.setType(event.to, this.now);
            this.sound.grow(event.to);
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
