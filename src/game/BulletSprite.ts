import { Direction } from '../model/Direction';
import { BULLET_GRADIENT } from './Defs';
import { svgEl } from './svg';

const RADIUS = 14;
const STRETCH = 1.4;

export class BulletSprite {

    private readonly el: SVGEllipseElement;

    constructor(parent: SVGGElement, direction: Direction) {
        const horizontal = direction === Direction.East || direction === Direction.West;
        this.el = svgEl('ellipse', {
            rx: horizontal ? RADIUS * STRETCH : RADIUS,
            ry: horizontal ? RADIUS : RADIUS * STRETCH,
            fill: `url(#${BULLET_GRADIENT})`,
            stroke: '#3a1d55',
            'stroke-width': 3,
            opacity: 0.85,
        }, parent);
    }

    moveTo(x: number, y: number) {
        this.el.setAttribute('cx', x.toFixed(1));
        this.el.setAttribute('cy', y.toFixed(1));
    }

    destroy() {
        this.el.remove();
    }
}
