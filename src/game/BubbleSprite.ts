import { Bubble, Special } from '../model/Board';
import { BubbleType, getGradientId, getSize } from '../model/BubbleType';
import { svgEl } from './svg';

const BREATH_AMOUNT = 0.04;
const BREATH_PERIOD_MS = 1600;
const SQUASH_MS = 260;
const GROW_RATE_MS = 70;
const BLINK_MS = 140;
/** One turn of a wrap bubble's orbit ring. */
const ORBIT_PERIOD_MS = 4000;

/**
 * A bubble character drawn around its cell centre. All animation is worked out from
 * time and the current state, so nothing drifts however long the game runs.
 */
export class BubbleSprite {

    private readonly group: SVGGElement;
    private readonly body: SVGGElement;
    private readonly head: SVGEllipseElement;
    private readonly eyes: SVGEllipseElement[];
    private readonly pupils: SVGEllipseElement[];
    /** Tough bubbles: the shell, and the crack drawn on it once hit. */
    private readonly shell: SVGCircleElement | null = null;
    private readonly crack: SVGPathElement | null = null;
    /** Diagonal bubbles: arrowheads pointing the way the bullets will go. */
    private readonly arrows: SVGPathElement[] = [];
    /** Wrap bubbles: a dashed ring that turns slowly. */
    private readonly orbit: SVGCircleElement | null = null;

    private cell: Bubble;
    private type: BubbleType;
    private radius: number;
    private squashUntil = 0;
    private nextBlinkAt: number;
    private readonly phase: number;

    constructor(parent: SVGGElement, cx: number, cy: number, cell: Bubble, seed: number) {
        this.cell = cell;
        this.type = cell.stage;
        this.radius = getSize(cell.stage) / 2;
        this.phase = (seed * 0.37) % 1;
        this.nextBlinkAt = 1500 + ((seed * 977) % 4000);

        this.group = svgEl('g', { transform: `translate(${cx} ${cy})`, class: 'bubble-sprite' }, parent);
        this.body = svgEl('g', {}, this.group);
        this.head = svgEl('ellipse', { stroke: '#000', 'stroke-width': 5 }, this.body);
        // The shell sits between the face and the eyes, so the eyes peek over it.
        if (cell.special === Special.Tough) {
            this.shell = svgEl('circle', { class: 'bubble-shell' }, this.body);
            this.crack = svgEl('path', { class: 'bubble-crack' }, this.body);
        }
        this.eyes = [0, 1].map(() => svgEl('ellipse', { fill: '#fff', stroke: '#000', 'stroke-width': 3 }, this.body));
        this.pupils = [0, 1].map(() => svgEl('ellipse', { fill: '#000' }, this.body));

        if (cell.special === Special.Diagonal) {
            this.arrows = [0, 1, 2, 3].map(() => svgEl('path', { class: 'bubble-arrow' }, this.group));
        } else if (cell.special === Special.Wrap) {
            this.orbit = svgEl('circle', { class: 'bubble-orbit' }, this.group);
        }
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

    update(now: number, dt: number) {
        const target = getSize(this.type) / 2;
        if (Math.abs(target - this.radius) > 0.05) {
            this.radius += (target - this.radius) * Math.min(1, dt / GROW_RATE_MS);
            this.layout();
        }

        const breath = Math.sin((now / BREATH_PERIOD_MS + this.phase) * Math.PI * 2) * BREATH_AMOUNT;
        let sx = 1 - breath / 2;
        let sy = 1 + breath;

        const squashLeft = this.squashUntil - now;
        if (squashLeft > 0) {
            const t = squashLeft / SQUASH_MS;
            const wobble = Math.sin((1 - t) * Math.PI * 3) * t * 0.25;
            sx += wobble;
            sy -= wobble;
        }
        this.body.setAttribute('transform', `scale(${sx.toFixed(3)} ${sy.toFixed(3)})`);

        if (now >= this.nextBlinkAt + BLINK_MS) {
            this.nextBlinkAt = now + 2500 + Math.random() * 4000;
        }
        const blinking = now >= this.nextBlinkAt;
        const eyeScale = blinking ? 0.15 : 1;
        const eyeR = this.radius * 0.3;
        for (const eye of this.eyes) eye.setAttribute('ry', String(eyeR * eyeScale));
        for (const pupil of this.pupils) pupil.style.display = blinking ? 'none' : '';

        if (this.orbit) {
            const angle = ((now / ORBIT_PERIOD_MS + this.phase) % 1) * 360;
            this.orbit.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
        }
    }

    destroy() {
        this.group.remove();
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

        const eyeR = r * 0.3;
        const eyeY = -r / 1.2;
        [-1, 1].forEach((side, i) => {
            const x = side * r / 2;
            this.eyes[i].setAttribute('cx', String(x));
            this.eyes[i].setAttribute('cy', String(eyeY));
            this.eyes[i].setAttribute('rx', String(eyeR));
            this.eyes[i].setAttribute('ry', String(eyeR));
            this.pupils[i].setAttribute('cx', String(x));
            this.pupils[i].setAttribute('cy', String(eyeY + eyeR * 0.2));
            this.pupils[i].setAttribute('rx', String(eyeR / 3));
            this.pupils[i].setAttribute('ry', String(eyeR / 3));
        });

        if (this.shell) {
            this.shell.setAttribute('r', String(r + 7));
            // Zigzag cracks running in from the shell's lower right, clear of the eyes.
            const c = r + 7;
            this.crack!.setAttribute('d', `M ${c * 0.97} ${c * 0.25} l ${-c * 0.3} ${c * 0.08} l ${-c * 0.1} ${c * 0.22} l ${-c * 0.22} ${c * 0.05}`
                + ` M ${c * 0.35} ${c * 0.94} l ${-c * 0.05} ${-c * 0.28} l ${-c * 0.2} ${-c * 0.08}`);
        }
        const ring = r + 12;
        this.arrows.forEach((arrow, i) => {
            // NE, SE, SW, NW
            const angle = 45 + i * 90;
            arrow.setAttribute('d', 'M -9 -6 L 0 6 L 9 -6');
            arrow.setAttribute('transform', `rotate(${angle}) translate(0 ${-ring}) rotate(180)`);
        });
        this.orbit?.setAttribute('r', String(ring));
    }
}
