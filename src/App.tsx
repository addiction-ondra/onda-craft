import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { GameController } from './controller/GameController';
import { Hud } from './ui/Hud';
import { ArchitectMenu, BreakOverlay, MeadowConfirm, MissionIntro, MissionMenu, StartScreen, Success, TemplateDone } from './ui/Overlays';
import { ParentZone } from './ui/ParentZone';
import { QuizOverlay } from './ui/QuizOverlay';
import { TreasureOverlay } from './ui/TreasureOverlay';
import { WorldsMap } from './ui/WorldsMap';
import { allMissionsDone } from './game/rewards';
import { WORLDS } from './game/worlds';
import { TravelOverlay } from './ui/TravelOverlay';
import { PuzzleGame } from './ui/PuzzleGame';
import { SlingshotGame } from './ui/SlingshotGame';
import { MemoryGame } from './ui/MemoryGame';
import { PaintShipGame } from './ui/PaintShipGame';
import { DigGame } from './ui/DigGame';
import { DotsGame } from './ui/DotsGame';
import { WhackGame } from './ui/WhackGame';
import { TeethGame } from './ui/TeethGame';
import { NewsOverlay } from './ui/NewsOverlay';
import { SkateGame } from './ui/SkateGame';
import { ArcheryGame } from './ui/ArcheryGame';
import { SantaGames } from './ui/SantaGames';
import { PlatformGame } from './ui/PlatformGame';

export default function App() {
  const [game] = useState(() => new GameController());
  const ui = useSyncExternalStore(game.subscribe, game.getSnapshot);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (host.current) game.mount(host.current);
    return () => game.unmount();
  }, [game]);

  const o = ui.overlay;
  return (
    <div className="app">
      <div ref={host} className="canvas-host" />
      {ui.started && <Hud game={game} ui={ui} />}
      {o?.kind === 'missions' && <MissionMenu game={game} ui={ui} />}
      {o?.kind === 'intro' && <MissionIntro game={game} id={o.mission} />}
      {o?.kind === 'success' && <Success game={game} ui={ui} id={o.mission} keyAwarded={o.keyAwarded} />}
      {o?.kind === 'architect' && <ArchitectMenu game={game} ui={ui} noRoom={o.noRoom} />}
      {o?.kind === 'meadowConfirm' && <MeadowConfirm game={game} />}
      {o?.kind === 'worlds' && <WorldsMap game={game} current={ui.worldId} keys={ui.keys} />}
      {o?.kind === 'treasure' && (
        <TreasureOverlay
          game={game}
          keys={ui.keys}
          current={ui.worldId}
          fresh={o.fresh}
          allDone={allMissionsDone(ui.completed, ui.worldId)}
        />
      )}
      {o?.kind === 'travel' && <TravelOverlay to={o.to} />}
      {o?.kind === 'puzzle' && <PuzzleGame game={game} />}
      {o?.kind === 'sling' && <SlingshotGame game={game} />}
      {o?.kind === 'memory' && <MemoryGame game={game} />}
      {o?.kind === 'paint' && <PaintShipGame game={game} />}
      {o?.kind === 'dig' && <DigGame game={game} />}
      {o?.kind === 'skate' && <SkateGame game={game} />}
      {o?.kind === 'dots' && <DotsGame game={game} />}
      {o?.kind === 'whack' && <WhackGame game={game} />}
      {o?.kind === 'teeth' && <TeethGame game={game} />}
      {o?.kind === 'santa' && <SantaGames game={game} />}
      {o?.kind === 'news' && <NewsOverlay game={game} items={o.items} />}
      {o?.kind === 'archery' && <ArcheryGame game={game} />}
      {o?.kind === 'platform' && <PlatformGame game={game} />}
      {o?.kind === 'templateDone' && <TemplateDone game={game} template={o.template} />}
      {o?.kind === 'parents' && <ParentZone game={game} ui={ui} />}
      {o?.kind === 'break' && <BreakOverlay game={game} />}
      {o?.kind === 'quiz' && (
        <QuizOverlay game={game} quiz={o.quiz} wrong={o.wrong} solved={o.solved} help={o.help} boxBlock={WORLDS[ui.worldId].boxBlock} />
      )}
      {!ui.started && <StartScreen game={game} />}
    </div>
  );
}
