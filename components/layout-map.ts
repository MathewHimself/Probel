/** Где стоит навык на карте и как выглядит. Поле 1440 × 900. */
export type Spot = { x: number; y: number; cap: 'below' | 'above' | 'side'; icon: string };
export const SPOTS: Record<string, Spot> = {
  scenarios: { x: 150, y: 695, cap: 'below', icon: 'M6 5h5v5H6zM13 14h5v5h-5zM8.5 10v6.5H13' },
  prototypes: { x: 370, y: 602, cap: 'below', icon: 'M5 4l6 15 2.2-6.3L19.5 10z' },
  components: { x: 300, y: 776, cap: 'below', icon: 'M12 4l3.5 3.5L12 11 8.5 7.5zM12 13l3.5 3.5L12 20l-3.5-3.5zM4 12l3.5-3.5L11 12l-3.5 3.5zM13 12l3.5-3.5L20 12l-3.5 3.5z' },
  visual: { x: 130, y: 520, cap: 'below', icon: 'M4 5h16v14H4zM4 10h16M10 10v9' },
  metrics: { x: 610, y: 472, cap: 'side', icon: 'M5 19V11M10 19V5M15 19v-9M20 19v-5' },
  'design-system': { x: 600, y: 696, cap: 'below', icon: 'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4' },
  handoff: { x: 880, y: 616, cap: 'side', icon: 'M9 7l-5 5 5 5M15 7l5 5-5 5' },
  interviews: { x: 470, y: 306, cap: 'below', icon: 'M5 5h14v10h-8l-4 4v-4H5z' },
  insights: { x: 690, y: 240, cap: 'below', icon: 'M9 17h6M10 20h4M8.5 14a5.5 5.5 0 1 1 7 0c-.6.5-.9 1.2-1 3h-5c-.1-1.8-.4-2.500-1-3z' },
  hypotheses: { x: 850, y: 346, cap: 'side', icon: 'M10 4v6l-5 9h14l-5-9V4M9 4h6M8 15h8' },
  defense: { x: 975, y: 462, cap: 'side', icon: 'M12 4l7 3v5c0 4-3 6.500-7 8-4-1.500-7-4-7-8V7z' },
  motion: { x: 290, y: 400, cap: 'above', icon: 'M4 12h4M6 7h5M6 17h5M20 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z' },
};
export const GOAL = { x: 1130, y: 215 };
/** Откуда, куда, изгиб у начала, изгиб у конца, основной ли путь. */
export type Edge = [from: string, to: string, ax: number, ay: number, bx: number, by: number, main?: true];
export const EDGES: Edge[] = [
  ['scenarios', 'prototypes', 70, -15, -90, 10, true],
  ['prototypes', 'metrics', 90, -10, -90, 20, true],
  ['metrics', 'hypotheses', 80, -10, -110, 30, true],
  ['hypotheses', 'goal', 110, -30, -90, 85, true],
  ['components', 'design-system', 100, 10, -120, 10],
  ['design-system', 'handoff', 120, -10, -80, 30],
  ['handoff', 'goal', 360, -50, 90, 185],
  ['visual', 'motion', 60, -25, -70, 20],
  ['scenarios', 'interviews', 100, -145, -140, 40],
  ['interviews', 'insights', 100, -28, -90, 25],
  ['insights', 'hypotheses', 90, -25, -60, -50],
  ['metrics', 'defense', 30, 130, -115, 145],
  ['defense', 'goal', 75, -85, -40, 115],
];
