export interface HandmadeLevel {
    readonly rows: readonly string[];
    readonly tip: string;
    /** Highlight the first move of the solution. */
    readonly guided?: boolean;
}

/** Easy's opening levels, each teaching one idea. Board notation is described in Board.parse. */
export const EASY_OPENING: readonly HandmadeLevel[] = [
    {
        tip: 'Tap the red bubble. It pops and fires bullets up, down, left and right.',
        guided: true,
        rows: ['.....', '..r..', '.....', '..r..', '.....', '.....'],
    },
    {
        tip: 'Bubbles grow when tapped: blue, yellow, green, then red. Red pops on the next tap.',
        guided: true,
        rows: ['.....', '.....', '..g..', '.....', '.....', '.....'],
    },
    {
        tip: 'A bullet pops any red bubble it hits, and that one fires bullets too. One tap can clear a row.',
        rows: ['.....', 'r.r.r', '.....', '.....', '.....', '.....'],
    },
    {
        tip: 'Chains can turn corners.',
        rows: ['r...r', '.....', '.....', '.....', 'r...r', '.....'],
    },
    {
        tip: 'Bullets also grow the bubbles they hit. Sometimes the best first tap isn’t a pop.',
        rows: ['.....', '.r.g.', '.....', '.r...', '.....', '.....'],
    },
    {
        tip: 'There’s often more than one way. Can you find the shortest?',
        rows: ['..r..', '.....', 'r.y.r', '.....', '..r..', '.....'],
    },
    {
        tip: 'A bullet stops at the first bubble it hits, even a small one.',
        rows: ['.....', 'r.y.r', '.....', '.....', '.....', '.....'],
    },
    {
        tip: 'Stones block bullets. Find a way around them.',
        rows: ['.....', '.r#r.', '.....', '.r.r.', '.....', '.....'],
    },
    {
        tip: 'Tough bubbles have a shell: the first hit cracks it, the next one counts.',
        rows: ['.....', '.....', 'r.rt.r', '.....', '.....', '.....'],
    },
    {
        tip: 'Put it all together. Hold a red bubble (or hover over it) to preview where its bullets will go.',
        rows: ['y.r.y', '.....', 'r.g.r', '.....', 'y.r.y', '.....'],
    },
];
