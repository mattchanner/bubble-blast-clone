import { BubbleType, getGradientId, getSize } from '../model/BubbleType';
import { svgEl } from './svg';

const BREATH_AMOUNT = 0.04;
const BREATH_PERIOD_MS = 1600;
const SQUASH_MS = 260;
const GROW_RATE_MS = 70;
const BLINK_MS = 140;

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

    private type: BubbleType;
    private radius: number;
    private squashUntil = 0;
    private nextBlinkAt: number;
    private readonly phase: number;

    constructor(parent: SVGGElement, cx: number, cy: number, type: BubbleType, seed: number) {
        this.type = type;
        this.radius = getSize(type) / 2;
        this.phase = (seed * 0.37) % 1;
        this.nextBlinkAt = 1500 + ((seed * 977) % 4000);

        this.group = svgEl('g', { transform: `translate(${cx} ${cy})`, class: 'bubble-sprite' }, parent);
        this.body = svgEl('g', {}, this.group);
        this.head = svgEl('ellipse', { stroke: '#000', 'stroke-width': 5 }, this.body);
        this.eyes = [0, 1].map(() => svgEl('ellipse', { fill: '#fff', stroke: '#000', 'stroke-width': 3 }, this.body));
        this.pupils = [0, 1].map(() => svgEl('ellipse', { fill: '#000' }, this.body));
        this.applyType();
        this.layout();
    }

    getType() {
        return this.type;
    }

    /** Moves to a new stage with a squash, easing to the new size. */
    setType(type: BubbleType, now: number) {
        this.type = type;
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
    }

    destroy() {
        this.group.remove();
    }

    private applyType() {
        this.head.setAttribute('fill', `url(#${getGradientId(this.type)})`);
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
    }
}
