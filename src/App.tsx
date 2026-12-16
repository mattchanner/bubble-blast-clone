import { useMemo, useState } from 'react';
import GameScreen from './components/GameScreen';
import MenuScreen from './components/MenuScreen';
import { Sound } from './game/Sound';
import { DifficultyLevel } from './model/Difficulty';
import { Progress } from './model/Progress';

type Screen =
    | { name: 'menu' }
    | { name: 'game'; difficulty: DifficultyLevel; level: number };

function browserStorage() {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

export default function App() {
    const progress = useMemo(() => new Progress(browserStorage()), []);
    const sound = useMemo(() => new Sound(progress.isMuted()), [progress]);
    const [screen, setScreen] = useState<Screen>({ name: 'menu' });
    const [muted, setMuted] = useState(progress.isMuted());

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        sound.setMuted(next);
        progress.setMuted(next);
        if (!next) sound.unlock();
    };

    if (screen.name === 'menu') {
        return (
            <MenuScreen
                progress={progress}
                sound={sound}
                muted={muted}
                onToggleMute={toggleMute}
                onPlay={(difficulty, level) => setScreen({ name: 'game', difficulty, level })}
            />
        );
    }

    return (
        <GameScreen
            // A new key remounts the screen, giving each level a fresh session and renderer.
            key={`${screen.difficulty}-${screen.level}`}
            difficulty={screen.difficulty}
            levelNumber={screen.level}
            progress={progress}
            sound={sound}
            muted={muted}
            onToggleMute={toggleMute}
            onPlayLevel={level => setScreen({ ...screen, level })}
            onMenu={() => setScreen({ name: 'menu' })}
        />
    );
}
