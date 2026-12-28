import { useMemo, useState } from 'react';
import Backdrop from './components/Backdrop';
import GameScreen from './components/GameScreen';
import LevelsScreen from './components/LevelsScreen';
import MenuScreen from './components/MenuScreen';
import { Haptics } from './game/Haptics';
import { LevelService, WorkerLike } from './game/LevelService';
import { Sound } from './game/Sound';
import { dateKey } from './model/Daily';
import { DifficultyLevel } from './model/Difficulty';
import { LevelRef, refKey } from './model/LevelGenerator';
import { Progress } from './model/Progress';
import { sceneFor, sceneForLevel } from './model/Scenes';

type Screen =
    | { name: 'menu' }
    | { name: 'levels'; difficulty: DifficultyLevel }
    | { name: 'game'; level: LevelRef };

function browserStorage() {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

function startWorker(): WorkerLike | null {
    try {
        return new Worker(new URL('./game/levelWorker.ts', import.meta.url), { type: 'module' }) as WorkerLike;
    } catch {
        return null;
    }
}

// One for the life of the page, outside React so nothing starts a second worker.
const levels = new LevelService(startWorker());

export default function App() {
    const progress = useMemo(() => new Progress(browserStorage()), []);
    const sound = useMemo(() => new Sound(progress.isMuted(), progress.playsMusic()), [progress]);
    const haptics = useMemo(() => new Haptics(progress.vibrates()), [progress]);
    const [screen, setScreen] = useState<Screen>({ name: 'menu' });
    const [muted, setMuted] = useState(progress.isMuted());
    const [music, setMusic] = useState(progress.playsMusic());
    const [vibrates, setVibrates] = useState(progress.vibrates());

    const toggleMute = () => {
        const next = !muted;
        setMuted(next);
        sound.setMuted(next);
        progress.setMuted(next);
        if (!next) sound.unlock();
    };

    const toggleMusic = () => {
        // While muted the button reads "Music off", so pressing it always turns music on.
        const next = muted || !music;
        setMusic(next);
        progress.setPlaysMusic(next);
        sound.setMusic(next);
        // Asking for music means wanting to hear it.
        if (next && muted) toggleMute();
        else if (next) sound.unlock();
    };

    const toggleVibrate = () => {
        const next = !vibrates;
        setVibrates(next);
        haptics.setEnabled(next);
        progress.setVibrates(next);
        if (next) haptics.pop(5);
    };

    const showMenu = () => setScreen({ name: 'menu' });
    const play = (level: LevelRef) => {
        if (level.kind === 'numbered') progress.setLastPlayed(level.difficulty);
        setScreen({ name: 'game', level });
    };

    switch (screen.name) {
        case 'menu':
            return (
                <>
                    <Backdrop scene={sceneForLevel(progress.get(progress.lastPlayed()).unlocked).id} drifting />
                    <MenuScreen
                        progress={progress}
                        sound={sound}
                        muted={muted}
                        onToggleMute={toggleMute}
                        music={music}
                        onToggleMusic={toggleMusic}
                        vibrates={vibrates}
                        onToggleVibrate={toggleVibrate}
                        onPlay={(difficulty, number) => play({ kind: 'numbered', difficulty, number })}
                        onPlayDaily={() => play({ kind: 'daily', date: dateKey(new Date()) })}
                        onLevels={difficulty => setScreen({ name: 'levels', difficulty })}
                    />
                </>
            );
        case 'levels':
            return (
                <>
                    <Backdrop scene={sceneForLevel(progress.get(screen.difficulty).unlocked).id} />
                    <LevelsScreen
                        difficulty={screen.difficulty}
                        progress={progress.get(screen.difficulty)}
                        totalStars={progress.totalStars(screen.difficulty)}
                        onPlay={number => play({ kind: 'numbered', difficulty: screen.difficulty, number })}
                        onMenu={showMenu}
                    />
                </>
            );
        case 'game':
            return (
                <>
                    <Backdrop scene={sceneFor(screen.level).id} />
                    <GameScreen
                        // A new key remounts the screen, giving each level a fresh session and renderer.
                        key={refKey(screen.level)}
                        levelRef={screen.level}
                        levels={levels}
                        progress={progress}
                        sound={sound}
                        haptics={haptics}
                        muted={muted}
                        onToggleMute={toggleMute}
                        onPlay={play}
                        onMenu={showMenu}
                    />
                </>
            );
    }
}
