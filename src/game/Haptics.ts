/** Small vibrations on phones that support them. */
export class Haptics {

    constructor(private enabled: boolean) {}

    /** Whether it is worth offering a vibration setting: desktop browsers have the API but nothing to shake. */
    static supported() {
        return typeof navigator.vibrate === 'function' && window.matchMedia('(pointer: coarse)').matches;
    }

    setEnabled(enabled: boolean) {
        this.enabled = enabled;
    }

    /** Pops deeper into a chain buzz a little longer. */
    pop(chainIndex: number) {
        this.vibrate(10 + Math.min(chainIndex, 10) * 3);
    }

    win() {
        this.vibrate([40, 60, 40, 60, 90]);
    }

    private vibrate(pattern: number | number[]) {
        if (this.enabled && Haptics.supported()) navigator.vibrate(pattern);
    }
}
