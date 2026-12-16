import Point from './Point';

export default class Rect {

    public static readonly EMPTY = new Rect(0, 0, 0, 0);

    constructor(
        private readonly x: number,
        private readonly y: number,
        private readonly width: number,
        private readonly height: number) {
    }

    getX() { return this.x; }
    getY() { return this.y; }
    getWidth() { return this.width; }
    getHeight() { return this.height; }
    getTop() { return this.y; }
    getLeft() { return this.x; }
    getBottom() { return this.y + this.height; }
    getRight() { return this.x + this.width; }
    getCenterX() { return this.x + this.width / 2; }
    getCenterY() { return this.y + this.height / 2; }

    getCenter() {
        return new Point(this.getCenterX(), this.getCenterY());
    }

    move(newX: number, newY: number) {
        return new Rect(newX, newY, this.width, this.height);
    }

    /** True when the two rectangles overlap by a non-zero area. */
    intersects(rect: Rect) {
        if (this.getBottom() <= rect.getTop()) return false;
        if (this.getTop() >= rect.getBottom()) return false;
        if (this.getRight() <= rect.getLeft()) return false;
        if (this.getLeft() >= rect.getRight()) return false;
        return true;
    }

    contains(x: number, y: number) {
        return x >= this.x && x <= this.getRight()
            && y >= this.y && y <= this.getBottom();
    }
}
