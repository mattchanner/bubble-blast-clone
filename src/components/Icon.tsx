const PATHS = {
    menu: 'M4 11 L12 4 L20 11 M6.5 9.5 V20 H17.5 V9.5',
    restart: 'M19 12 A7 7 0 1 1 16.5 6.6 M17 2.5 V7 H12.5',
    undo: 'M8 5 L4 9 L8 13 M4 9 H14 A5 5 0 0 1 14 19 H9',
    hint: 'M9 17 H15 M10 20.5 H14 M9 17 C9 14 6 13 6 9 A6 6 0 0 1 18 9 C18 13 15 14 15 17',
    sound: 'M4 9.5 V14.5 H7.5 L12 18.5 V5.5 L7.5 9.5 Z M15.5 9 A4.5 4.5 0 0 1 15.5 15 M18 6.5 A8 8 0 0 1 18 17.5',
    music: 'M9 18 V5.5 L19 3.5 V16 M9 18 A2.5 2.5 0 1 1 4 18 A2.5 2.5 0 1 1 9 18 M19 16 A2.5 2.5 0 1 1 14 16 A2.5 2.5 0 1 1 19 16',
    vibrate: 'M8 4 H16 V20 H8 Z M4 9 V15 M20 9 V15',
    muted: 'M4 9.5 V14.5 H7.5 L12 18.5 V5.5 L7.5 9.5 Z M16 9.5 L21 14.5 M21 9.5 L16 14.5',
};

export default function Icon({ name }: { name: keyof typeof PATHS }) {
    return (
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
