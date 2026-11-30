import { Container, Graphics, Text } from 'pixi.js';
import { SoundEngine } from '../audio/SoundEngine';
import { VoicePlayer } from '../audio/VoicePlayer';
import type { AssetManager } from '../engine/assets/AssetManager';
import type { BaseExperiment } from '../experiments/BaseExperiment';
import { BenchExperiment } from '../experiments/BenchExperiment';
import { BoxingExperiment } from '../experiments/BoxingExperiment';
import { CandyExperiment } from '../experiments/CandyExperiment';
import { CardioExperiment } from '../experiments/CardioExperiment';
import { PullupExperiment } from '../experiments/PullupExperiment';

export class PreviewScene {
  public readonly root = new Container();
  private readonly experiments: BaseExperiment[] = [];
  private readonly labels: Text[] = [];
  private readonly frames = new Graphics();

  constructor(assets: AssetManager, sound: SoundEngine) {
    this.root.addChild(this.frames);

    // Five toys at once in the asset sheet: keep their voices silent (a never-enabled engine).
    const voice = new VoicePlayer(new SoundEngine());
    const makeCtx = () => ({ assets, sound, voice, stage: new Container() });
    this.experiments.push(
      new PullupExperiment(makeCtx()),
      new BoxingExperiment(makeCtx()),
      new BenchExperiment(makeCtx()),
      new CardioExperiment(makeCtx()),
      new CandyExperiment(makeCtx()),
    );

    const titles = ['PULL-UP', 'BOXING', 'BENCH', 'CARDIO', 'CANDY'];
    this.experiments.forEach((exp, idx) => {
      this.root.addChild(exp.root);
      const label = new Text({
        text: titles[idx],
        style: {
          fontFamily: 'Poppins, sans-serif',
          fontSize: 13,
          fontWeight: '700',
          fill: '#281C2A',
          letterSpacing: 3,
        },
      });
      label.anchor.set(0.5);
      this.labels.push(label);
      this.root.addChild(label);
    });
  }

  public layout(width: number, height: number): void {
    this.frames.clear();
    const cols = width >= 960 ? 5 : 2;
    const rows = Math.ceil(this.experiments.length / cols);
    const cellW = width / cols;
    const cellH = (height - 40) / rows;

    this.experiments.forEach((exp, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cx = (c + 0.5) * cellW;
      const cy = 20 + (r + 0.5) * cellH;
      exp.layout(width, height);
      // Override stageGroup positioning for grid cell
      const stageChild = exp.root.children[1];
      if (stageChild) {
        const s = Math.min(cellW / 320, cellH / 320, 0.88);
        stageChild.position.set(cx, cy);
        stageChild.scale.set(s);
      }
      this.labels[idx].position.set(cx, 20 + r * cellH + cellH - 22);
    });
  }

  public update(dt: number): void {
    for (const e of this.experiments) {
      e.update(dt);
    }
  }

  public destroy(): void {
    for (const e of this.experiments) {
      e.destroy();
    }
    this.root.destroy({ children: true });
  }
}
