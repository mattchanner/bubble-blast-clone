/** Bubble stages, smallest first. A Red bubble pops on its next hit. */
export enum BubbleType {
    Blue,
    Yellow,
    Green,
    Red
}

export const ALL_TYPES: readonly BubbleType[] = [BubbleType.Blue, BubbleType.Yellow, BubbleType.Green, BubbleType.Red];

/** Diameter in board units (a cell is 120 units square). */
export function getSize(type: BubbleType) {
    switch (type) {
        case BubbleType.Blue: return 50;
        case BubbleType.Yellow: return 60;
        case BubbleType.Green: return 72;
        case BubbleType.Red: return 90;
    }
}

/** Id of the SVG gradient used to fill a bubble of this type. */
export function getGradientId(type: BubbleType) {
    switch (type) {
        case BubbleType.Blue: return 'body_grad_blue';
        case BubbleType.Yellow: return 'body_grad_yellow';
        case BubbleType.Green: return 'body_grad_green';
        case BubbleType.Red: return 'body_grad_red';
    }
}

export function typeName(type: BubbleType) {
    return ['blue', 'yellow', 'green', 'red'][type];
}

/** The stage a bubble moves to when hit. Red has no next stage: it pops instead. */
export function nextType(current: BubbleType): BubbleType | null {
    return current === BubbleType.Red ? null : current + 1;
}

/** How many hits a plain bubble of this type takes to pop. */
export function hitsToPop(type: BubbleType) {
    return BubbleType.Red - type + 1;
}
