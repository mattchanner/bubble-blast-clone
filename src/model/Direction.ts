export enum Direction {
    North,
    South,
    East,
    West
}

export const ALL_DIRECTIONS: readonly Direction[] = [Direction.North, Direction.South, Direction.East, Direction.West];

export function delta(direction: Direction): [dx: number, dy: number] {
    switch (direction) {
        case Direction.North: return [0, -1];
        case Direction.South: return [0, 1];
        case Direction.East: return [1, 0];
        case Direction.West: return [-1, 0];
    }
}
