import Phaser from 'phaser';
import { BagScene } from './scenes/BagScene';
import { BattleScene } from './scenes/BattleScene';
import { BestiaryScene } from './scenes/BestiaryScene';
import { BootScene } from './scenes/BootScene';
import { CasePuzzleScene } from './scenes/CasePuzzleScene';
import { ChairPuzzleScene } from './scenes/ChairPuzzleScene';
import { ChapterCardScene } from './scenes/ChapterCardScene';
import { DialogueScene } from './scenes/DialogueScene';
import { FindScene } from './scenes/FindScene';
import { FinaleScene } from './scenes/FinaleScene';
import { HudScene } from './scenes/HudScene';
import { LanguageScene } from './scenes/LanguageScene';
import { LetterPuzzleScene } from './scenes/LetterPuzzleScene';
import { NotebookScene } from './scenes/NotebookScene';
import { OpeningScene } from './scenes/OpeningScene';
import { PauseScene } from './scenes/PauseScene';
import { ReviveScene } from './scenes/ReviveScene';
import { TestMenuScene } from './scenes/TestMenuScene';
import { TitleScene } from './scenes/TitleScene';
import { WelcomeScene } from './scenes/WelcomeScene';
import { WorldScene } from './scenes/WorldScene';
import { initFullscreen } from './fullscreen';
import { initSound } from './sound';
import { state } from './state';
import { RES, VIEW } from './ui';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0b0d18',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: VIEW.width * RES, height: VIEW.height * RES },
  // 一手推搖桿、一手按互動，需要同時追蹤多根手指
  input: { activePointers: 3 },
  physics: { default: 'arcade' },
  scene: [BootScene, WelcomeScene, TitleScene, TestMenuScene, OpeningScene, WorldScene, HudScene, NotebookScene, DialogueScene, BattleScene, ReviveScene, ChairPuzzleScene, LetterPuzzleScene, CasePuzzleScene, PauseScene, LanguageScene, BagScene, FindScene, BestiaryScene, ChapterCardScene, FinaleScene],
});

initSound(game);
initFullscreen();

if (import.meta.env.DEV) Object.assign(window, { __game: game, __state: state });
