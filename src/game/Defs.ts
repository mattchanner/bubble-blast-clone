import { BubbleType, getGradientId } from '../model/BubbleType';
import { svgEl } from './svg';

export const BULLET_GRADIENT = 'bullet_grad';
export const WRAP_BULLET_GRADIENT = 'wrap_bullet_grad';
export const STONE_GRADIENT = 'stone_grad';

const BUBBLE_COLOURS: Record<BubbleType, [light: string, dark: string]> = {
    [BubbleType.Blue]: ['#6B9CE9', '#0348C9'],
    [BubbleType.Yellow]: ['#F2F75D', '#CACF00'],
    [BubbleType.Green]: ['#94FB4A', '#47CE0F'],
    [BubbleType.Red]: ['#E88792', '#D50100'],
};

/** Main colour of each bubble type, for particles and effects. */
export function bubbleColour(type: BubbleType) {
    return BUBBLE_COLOURS[type][1];
}

/** Adds the shared gradients to the SVG. */
export function createDefs(svg: SVGSVGElement) {
    const defs = svgEl('defs', {}, svg);
    for (const [type, [light, dark]] of Object.entries(BUBBLE_COLOURS)) {
        radialGradient(defs, getGradientId(Number(type) as BubbleType), light, dark);
    }
    radialGradient(defs, BULLET_GRADIENT, '#EED8F9', '#CC95E6');
    radialGradient(defs, WRAP_BULLET_GRADIENT, '#D8F9F4', '#3FC7D9');
    radialGradient(defs, STONE_GRADIENT, '#B9BDC6', '#5D6370');
}

function radialGradient(defs: SVGDefsElement, id: string, light: string, dark: string) {
    const gradient = svgEl('radialGradient', { id, cx: '35%', cy: '30%', fx: '30%', fy: '25%', r: '75%' }, defs);
    svgEl('stop', { offset: 0, 'stop-color': light }, gradient);
    svgEl('stop', { offset: 1, 'stop-color': dark }, gradient);
}
