export enum Direction {
    North,
    South,
    East,
    West,
    NorthEast,
    NorthWest,
    SouthEast,
    SouthWest,
}

export const ORTHOGONAL: readonly Direction[] = [Direction.North, Direction.South, Direction.East, Direction.West];

export const DIAGONAL: readonly Direction[] = [Direction.NorthEast, Direction.NorthWest, Direction.SouthEast, Direction.SouthWest];

export function delta(direction: Direction): [dx: number, dy: number] {
    switch (direction) {
        case Direction.North: return [0, -1];
        case Direction.South: return [0, 1];
        case Direction.East: return [1, 0];
        case Direction.West: return [-1, 0];
        case Direction.NorthEast: return [1, -1];
        case Direction.NorthWest: return [-1, -1];
        case Direction.SouthEast: return [1, 1];
        case Direction.SouthWest: return [-1, 1];
    }
}

export function isDiagonal(direction: Direction) {
    return DIAGONAL.includes(direction);
}
