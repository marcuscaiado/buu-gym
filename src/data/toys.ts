import type { ToyId } from '../types/gym';

export type TileId = ToyId | 'random';

export interface ToyDescriptor {
  id: TileId;
  title: string;
  stageColor: string;
  tileColor: string;
  accentColor: string;
  ariaLabel: string;
}

export const TOY_CATALOG: ToyDescriptor[] = [
  {
    id: 'pullup',
    title: 'Pull-up Buu',
    tileColor: '#E8C6D6',
    stageColor: '#EFCAD8',
    accentColor: '#CC547C',
    ariaLabel: 'Open Pull-up Buu interactive toy',
  },
  {
    id: 'boxing',
    title: 'Boxing Buu',
    tileColor: '#F5D678',
    stageColor: '#F6D776',
    accentColor: '#7058A8',
    ariaLabel: 'Open Boxing Buu interactive toy',
  },
  {
    id: 'bench',
    title: 'Bench Press Buu',
    tileColor: '#C3B4E8',
    stageColor: '#C3B4E8',
    accentColor: '#7058A8',
    ariaLabel: 'Open Bench Press Buu interactive toy',
  },
  {
    id: 'cardio',
    title: 'Cardio Buu',
    tileColor: '#D2E0C5',
    stageColor: '#D5E3C8',
    accentColor: '#7058A8',
    ariaLabel: 'Open Cardio Buu interactive toy',
  },
  {
    id: 'candy',
    title: 'Candy Buu',
    tileColor: '#F0BBA6',
    stageColor: '#F2B9A4',
    accentColor: '#E94E65',
    ariaLabel: 'Open Candy Buu interactive toy',
  },
  {
    id: 'random',
    title: 'Surprise Toy',
    tileColor: '#BFE0EA',
    stageColor: '#BFE0EA',
    accentColor: '#281C2A',
    ariaLabel: 'Open a random Buu toy',
  },
];

export const PLAYABLE_TOY_IDS: ToyId[] = ['pullup', 'boxing', 'bench', 'cardio', 'candy'];

export function getToyById(id: string): ToyDescriptor | undefined {
  return TOY_CATALOG.find((t) => t.id === id);
}
