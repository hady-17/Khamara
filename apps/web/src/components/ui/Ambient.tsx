import { cx } from '@/lib/utils';

type Orb = {
  /** RGB channels of a brand colour. */
  rgb: string;
  /** Strength at the centre, 0 to 1. */
  strength: number;
  /** Centre, as CSS positions. Outside 0–100% sits partly past the edge. Mirrored in Arabic. */
  x: string;
  y: string;
  /** Radius, relative to the standard one. */
  size: number;
};

const FOIL = '192 138 102';
const BLUSH = '226 168 140';
const FOREST = '30 83 58';
const BURGUNDY = '122 40 56';

/** Where the light falls, per kind of page. Keep to two to four circles that overlap. */
const SCENES = {
  /** Home, behind the category cards: the warmest one. */
  dawn: [
    { rgb: BLUSH, strength: 0.34, x: '4%', y: '58%', size: 1 },
    { rgb: FOREST, strength: 0.13, x: '24%', y: '86%', size: 0.75 },
    { rgb: FOIL, strength: 0.24, x: '102%', y: '62%', size: 1.1 },
    { rgb: BURGUNDY, strength: 0.09, x: '78%', y: '88%', size: 0.7 },
  ],
  /** Home, behind the new pieces. */
  dusk: [
    { rgb: FOREST, strength: 0.14, x: '100%', y: '46%', size: 1 },
    { rgb: BLUSH, strength: 0.36, x: '58%', y: '70%', size: 0.95 },
    { rgb: BURGUNDY, strength: 0.08, x: '-4%', y: '78%', size: 0.8 },
  ],
  /** Product lists: quiet, so the photos lead. */
  shelf: [
    { rgb: BLUSH, strength: 0.24, x: '96%', y: '22rem', size: 1 },
    { rgb: FOREST, strength: 0.1, x: '34%', y: '46rem', size: 0.9 },
    { rgb: FOIL, strength: 0.16, x: '104%', y: '78rem', size: 1 },
  ],
  /** One product: light gathers behind the details. */
  spotlight: [
    { rgb: BLUSH, strength: 0.34, x: '92%', y: '34%', size: 1 },
    { rgb: FOREST, strength: 0.11, x: '66%', y: '78%', size: 0.8 },
  ],
  /** Forms and account pages: just enough to not be flat. */
  hush: [
    { rgb: BLUSH, strength: 0.22, x: '100%', y: '16rem', size: 0.95 },
    { rgb: FOREST, strength: 0.08, x: '0%', y: '40rem', size: 0.9 },
  ],
} satisfies Record<string, Orb[]>;

const draw = ({ rgb, strength, x, y, size }: Orb) => {
  const stop = (share: number, at: number) =>
    `rgb(${rgb} / ${(strength * share).toFixed(3)}) ${at}%`;
  return `radial-gradient(circle calc(var(--r) * ${size}) at ${x} ${y}, ${stop(1, 0)}, ${stop(0.74, 25)}, ${stop(0.36, 50)}, ${stop(0.1, 75)}, ${stop(0, 100)})`;
};

/**
 * Soft light behind a section. The section needs `relative isolate`, which keeps the
 * light above its background and below its content. Leave some sections without it.
 */
export function Ambient({ scene, className }: { scene: keyof typeof SCENES; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx('ambient', className)}
      style={{ backgroundImage: SCENES[scene].map(draw).join(', ') }}
    />
  );
}
