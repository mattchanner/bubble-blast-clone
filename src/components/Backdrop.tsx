import { useEffect } from 'react';
import { Scene } from '../model/Scenes';
import './Backdrop.css';

/** The menu holds still after this long without input, so an open tab costs nothing. */
const REST_AFTER_MS = 25_000;

/** The scenery along the bottom of each scene. Drawn once and never animated. */
const SCENERY: Record<Scene['id'], React.ReactNode> = {
    deep: (
        <>
            <path className="far" d="M0 120 Q60 70 130 105 T260 90 T400 110 V200 H0 Z" />
            <path className="near" d="M0 160 Q80 130 170 155 T320 150 T400 140 V200 H0 Z" />
            <path className="near" d="M50 150 q-14 -40 2 -70 q-4 40 12 70 Z M66 150 q8 -34 -2 -52 q18 18 14 52 Z M330 148 q-12 -44 4 -78 q-6 44 10 78 Z" />
        </>
    ),
    reef: (
        <>
            <path className="far" d="M0 130 Q100 95 200 125 T400 115 V200 H0 Z" />
            <g className="near" fill="none" strokeWidth="13" strokeLinecap="round">
                <path d="M40 180 V110 M40 145 Q18 140 18 112 M40 135 Q64 130 62 96" />
                <path d="M345 180 V95 M345 140 Q320 134 322 104 M345 125 Q372 118 370 88" />
            </g>
            <path className="near" d="M0 170 Q110 145 210 168 T400 160 V200 H0 Z M150 172 a34 30 0 0 1 68 0 Z" />
        </>
    ),
    lagoon: (
        <>
            <path className="far" d="M0 110 Q50 98 100 110 T200 110 T300 110 T400 110 V200 H0 Z" />
            <path className="near" d="M0 150 Q50 136 100 150 T200 150 T300 150 T400 150 V200 H0 Z" />
        </>
    ),
    sunset: (
        <>
            <circle className="light" cx="200" cy="112" r="52" />
            <path className="far" d="M0 112 H400 V200 H0 Z" />
            <path className="near" d="M282 128 h64 l-12 16 h-40 Z M312 124 V74 l26 46 Z" />
            <path className="near" d="M0 165 Q50 153 100 165 T200 165 T300 165 T400 165 V200 H0 Z" />
        </>
    ),
    clouds: (
        <>
            <path className="far" d="M0 140 a40 40 0 0 1 70 -22 a48 48 0 0 1 90 6 a40 40 0 0 1 72 -8 a50 50 0 0 1 94 4 a42 42 0 0 1 74 16 V200 H0 Z" />
            <path className="near" d="M0 176 a34 34 0 0 1 60 -14 a44 44 0 0 1 82 4 a36 36 0 0 1 66 -4 a46 46 0 0 1 86 2 a38 38 0 0 1 70 -4 a34 34 0 0 1 36 16 V200 H0 Z" />
        </>
    ),
    starlight: (
        <>
            <path className="light" d="M30 20 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z M360 50 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z M120 70 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z M260 14 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z M205 96 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
            <path className="far" d="M0 200 A330 160 0 0 1 400 200 Z" />
        </>
    ),
};

/** Fills the page behind everything. The menu's lagoon also has bubbles drifting up it. */
export default function Backdrop({ scene, drifting = false }: { scene: Scene['id']; drifting?: boolean }) {
    // The page itself takes the scene's colour too, for overscroll and the phone's status bar.
    useEffect(() => {
        document.documentElement.dataset.scene = scene;
        const colour = getComputedStyle(document.documentElement).getPropertyValue('--scene-top').trim();
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colour);
    }, [scene]);

    useEffect(() => {
        if (!drifting) return;
        const root = document.documentElement;
        const events = ['pointermove', 'pointerdown', 'keydown', 'scroll'];
        let timer = 0;
        const stir = () => {
            delete root.dataset.resting;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => { root.dataset.resting = ''; }, REST_AFTER_MS);
        };
        stir();
        for (const name of events) window.addEventListener(name, stir, { passive: true });
        return () => {
            for (const name of events) window.removeEventListener(name, stir);
            window.clearTimeout(timer);
            delete root.dataset.resting;
        };
    }, [drifting]);

    return (
        <div className="backdrop" aria-hidden="true">
            <svg className="scenery" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">{SCENERY[scene]}</svg>
            {drifting && [0, 1, 2, 3, 4, 5].map(i => <span key={i} className="drift" />)}
        </div>
    );
}
