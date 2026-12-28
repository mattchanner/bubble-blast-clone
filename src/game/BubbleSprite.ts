import { Bubble, Special } from '../model/Board';
import { BubbleType, getGradientId, getSize } from '../model/BubbleType';
import { svgEl } from './svg';

const BREATH_AMOUNT = 0.04;
const BREATH_PERIOD_MS = 1600;
const SQUASH_MS = 260;
const GROW_RATE_MS = 70;
const BLINK_MS = 140;
const ENTER_MS = 420;
/** Red bubbles are ready to pop: now and then they shiver. */
const SHIVER_MS = 380;
const SHIVER_EVERY_MS = 9000;
/** How quickly pupils move to look at something. */
const GAZE_RATE_MS = 60;
/** One turn of a wrap bubble's orbit ring. */
const ORBIT_PERIOD_MS = 6000;

/** How a bubble feels, shown by its eyes and mouth. */
export type Mood = 'calm' | 'worried' | 'smug' | 'asleep';

/** A diagonal bubble's arrowhead, pointing up from its base. */
export const ARROW_PATH = 'M 0 -16 L 19 9 L 0 3 L -19 9 Z';

/** The mouth for a mood on a bubble of radius r. */
export function mouthPath(mood: Mood, r: number): string {
    const at = (x: number, y: number) => `${(x * r).toFixed(1)} ${(y * r).toFixed(1)}`;
    switch (mood) {
        case 'calm': return `M ${at(-0.24, 0.12)} Q ${at(0, 0.36)} ${at(0.24, 0.12)}`;
        case 'worried': return `M ${at(-0.26, 0.3)} Q ${at(-0.13, 0.08)} ${at(0, 0.22)} T ${at(0.26, 0.16)}`;
        case 'smug': return `M ${at(-0.3, 0.16)} Q ${at(0.12, 0.44)} ${at(0.36, -0.04)}`;
        case 'asleep': return `M ${at(-0.1, 0.2)} Q ${at(0, 0.26)} ${at(0.1, 0.2)}`;
    }
}

export interface FrameInfo {
    now: number;
    dt: number;
    /** What the bubbles are looking at, in board units. */
    gaze: readonly [x: number, y: number] | null;
    /** The player asked for less motion: no breathing, blinking or shivering. */
    still: boolean;
}

/**
 * A bubble character drawn around its cell centre. All animation is worked out from
 * time and the current state, so nothing drifts however long the game runs.
 */
export class BubbleSprite {

    private readonly group: SVGGElement;
    private readonly body: SVGGElement;
    private readonly head: SVGEllipseElement;
    private readonly mouth: SVGPathElement;
    private readonly eyes: SVGEllipseElement[];
    private readonly pupils: SVGEllipseElement[];
    /** Tough bubbles: the shell, and the crack drawn on it once hit. */
    private readonly shell: SVGCircleElement | null = null;
    private readonly crack: SVGPathElement | null = null;
    /** Wrap bubbles: a broken ring that turns slowly. */
    private readonly orbit: SVGCircleElement | null = null;

    private cell: Bubble;
    private type: BubbleType;
    private radius: number;
    private mood: Mood = 'calm';
    private look: [x: number, y: number] = [0, 0.2];
    private squashUntil = 0;
    private enterAt: number | null = null;
    private nextBlinkAt: number;
    private readonly phase: number;

    constructor(parent: SVGGElement, private readonly cx: number, private readonly cy: number, cell: Bubble, seed: number) {
        this.cell = cell;
        this.type = cell.stage;
        this.radius = getSize(cell.stage) / 2;
        this.phase = (seed * 0.37) % 1;
        this.nextBlinkAt = 1500 + ((seed * 977) % 4000);

        this.group = svgEl('g', { transform: `translate(${cx} ${cy})`, class: 'bubble-sprite' }, parent);
        // Markers sit at the edge of the cell whatever the bubble's size, clear of its eyes.
        if (cell.special === Special.Diagonal) {
            for (const angle of [45, 135, 225, 315]) {
                svgEl('path', { class: 'bubble-arrow', d: ARROW_PATH, transform: `rotate(${angle}) translate(0 -57)` }, this.group);
            }
        } else if (cell.special === Special.Wrap) {
            this.orbit = svgEl('circle', { class: 'bubble-orbit' }, this.group);
        }

        this.body = svgEl('g', {}, this.group);
        this.head = svgEl('ellipse', { stroke: '#1b1145', 'stroke-width': 5 }, this.body);
        // The shell sits between the face and the eyes, so the eyes peek over it.
        if (cell.special === Special.Tough) {
            this.shell = svgEl('circle', { class: 'bubble-shell' }, this.body);
            this.crack = svgEl('path', { class: 'bubble-crack' }, this.body);
        }
        this.mouth = svgEl('path', { class: 'bubble-mouth' }, this.body);
        this.eyes = [0, 1].map(() => svgEl('ellipse', { fill: '#fff', stroke: '#1b1145', 'stroke-width': 3 }, this.body));
        this.pupils = [0, 1].map(() => svgEl('ellipse', { fill: '#1b1145' }, this.body));
        this.applyType();
        this.layout();
    }

    getType() {
        return this.type;
    }

    getCell() {
        return this.cell;
    }

    /** Shows the bubble's new state (stage or cracked shell) with a squash, easing to the new size. */
    setCell(cell: Bubble, now: number) {
        this.cell = cell;
        this.type = cell.stage;
        this.squashUntil = now + SQUASH_MS;
        this.applyType();
    }

    /** Inflates into place, starting at `at`. */
    enter(at: number) {
        this.enterAt = at;
        this.body.setAttribute('transform', 'scale(0)');
    }

    setMood(mood: Mood) {
        if (mood === this.mood) return;
        this.mood = mood;
        this.layout();
    }

    /** Returns true while something quick is happening that needs every frame drawn. */
    update({ now, dt, gaze, still }: FrameInfo): boolean {
        let lively = false;

        const target = getSize(this.type) / 2;
        if (Math.abs(target - this.radius) > 0.05) {
            this.radius += (target - this.radius) * Math.min(1, dt / GROW_RATE_MS);
            this.layout();
            lively = true;
        }

        const breath = still ? 0 : Math.sin((now / BREATH_PERIOD_MS + this.phase) * Math.PI * 2) * BREATH_AMOUNT;
        let sx = 1 - breath / 2;
        let sy = 1 + breath;
        let dx = 0;

        const squashLeft = this.squashUntil - now;
        if (squashLeft > 0) {
            const t = squashLeft / SQUASH_MS;
            const wobble = Math.sin((1 - t) * Math.PI * 3) * t * 0.25;
            sx += wobble;
            sy -= wobble;
            lively = true;
        }

        if (this.enterAt !== null) {
            const t = Math.max(0, (now - this.enterAt) / ENTER_MS);
            // Swells past full size, then settles.
            const size = t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
            sx *= size;
            sy *= size;
            if (t >= 1) this.enterAt = null;
            lively = true;
        }

        if (this.type === BubbleType.Red && this.mood !== 'asleep' && !still) {
            const t = (now + this.phase * SHIVER_EVERY_MS) % SHIVER_EVERY_MS;
            if (t < SHIVER_MS) {
                dx = Math.sin(t / 11) * 2.4 * (1 - t / SHIVER_MS);
                lively = true;
            }
        }
        this.body.setAttribute('transform', `translate(${dx.toFixed(1)} 0) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`);

        if (now >= this.nextBlinkAt + BLINK_MS) {
            this.nextBlinkAt = now + 2500 + Math.random() * 4000;
        }
        if (this.moveEyes(gaze, dt, !still && now >= this.nextBlinkAt)) lively = true;

        if (this.orbit && !still) {
            const angle = ((now / ORBIT_PERIOD_MS + this.phase) % 1) * 360;
            this.orbit.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
        }
        return lively;
    }

    destroy() {
        this.group.remove();
    }

    /** Points the pupils at `gaze`. Returns true while they are still moving. */
    private moveEyes(gaze: FrameInfo['gaze'], dt: number, blinking: boolean): boolean {
        let goal: [number, number] = [0, 0.2];
        if (gaze) {
            const [gx, gy] = [gaze[0] - this.cx, gaze[1] - this.cy];
            const reach = Math.max(80, Math.hypot(gx, gy));
            goal = [gx / reach, gy / reach];
        }
        const [ox, oy] = [goal[0] - this.look[0], goal[1] - this.look[1]];
        const moving = Math.hypot(ox, oy) > 0.02;
        const ease = moving ? Math.min(1, dt / GAZE_RATE_MS) : 1;
        this.look = [this.look[0] + ox * ease, this.look[1] + oy * ease];

        const shut = blinking || this.mood === 'asleep';
        const eyeR = this.eyeRadius();
        const open = shut ? 0.12 : this.mood === 'smug' ? 0.6 : 1;
        [-1, 1].forEach((side, i) => {
            this.eyes[i].setAttribute('ry', (eyeR * open).toFixed(1));
            const pupil = this.pupils[i];
            pupil.style.display = shut ? 'none' : '';
            pupil.setAttribute('cx', (side * this.radius / 2 + this.look[0] * eyeR * 0.45).toFixed(1));
            pupil.setAttribute('cy', (this.eyeY() + this.look[1] * eyeR * 0.45 * open).toFixed(1));
        });
        return moving;
    }

    private eyeRadius() {
        return this.radius * (this.mood === 'worried' ? 0.37 : 0.31);
    }

    private eyeY() {
        return -this.radius / 1.35;
    }

    private applyType() {
        this.head.setAttribute('fill', `url(#${getGradientId(this.type)})`);
        this.crack?.style.setProperty('display', this.cell.cracked ? '' : 'none');
        this.shell?.classList.toggle('cracked', this.cell.cracked);
    }

    private layout() {
        const r = this.radius;
        this.head.setAttribute('rx', String(r));
        this.head.setAttribute('ry', String(r));
        this.mouth.setAttribute('d', mouthPath(this.mood, r));

        const eyeR = this.eyeRadius();
        // Frightened eyes are wide with small pupils.
        const pupilR = eyeR * (this.mood === 'worried' ? 0.32 : 0.46);
        [-1, 1].forEach((side, i) => {
            this.eyes[i].setAttribute('cx', String(side * r / 2));
            this.eyes[i].setAttribute('cy', String(this.eyeY()));
            this.eyes[i].setAttribute('rx', String(eyeR));
            this.pupils[i].setAttribute('rx', String(pupilR));
            this.pupils[i].setAttribute('ry', String(pupilR));
        });

        if (this.shell) {
            const c = r + 7;
            this.shell.setAttribute('r', String(c));
            // Zigzag cracks running in from the shell's lower right, clear of the eyes.
            this.crack!.setAttribute('d', `M ${c * 0.97} ${c * 0.25} l ${-c * 0.3} ${c * 0.08} l ${-c * 0.1} ${c * 0.22} l ${-c * 0.22} ${c * 0.05}`
                + ` M ${c * 0.35} ${c * 0.94} l ${-c * 0.05} ${-c * 0.28} l ${-c * 0.2} ${-c * 0.08}`);
        }
        this.orbit?.setAttribute('r', String(Math.max(44, r + 9)));
    }
}
