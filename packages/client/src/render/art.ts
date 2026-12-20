/**
 * Painted art (REQUIREMENTS §5: "better art later is a content change").
 * Hand-painted sprites and textures, generated and then cut into the files
 * under src/art/ (see docs/ART.md for where each came from). The parts kit
 * draws from these when they have loaded and falls back to its code-drawn
 * vector parts when they have not, so nothing depends on them to run.
 */
import backdropUrl from '../art/backdrop.jpg';
import groundUrl from '../art/ground.png';
import ballRedUrl from '../art/ball-red.png';
import ballGreenUrl from '../art/ball-green.png';
import plankUrl from '../art/plank.png';
import rampUrl from '../art/ramp.png';
import dominoUrl from '../art/domino.png';
import trampolineUrl from '../art/trampoline.png';
import bushUrl from '../art/deco-bush.png';
import grassUrl from '../art/deco-grass.png';
import berriesUrl from '../art/deco-berries.png';
import rockUrl from '../art/deco-rock.png';

export type Art = {
  backdrop: HTMLImageElement;
  ground: HTMLImageElement;
  /** Ball sprites by swatch colour. */
  balls: Record<string, HTMLImageElement>;
  plank: HTMLImageElement;
  ramp: HTMLImageElement;
  domino: HTMLImageElement;
  trampoline: HTMLImageElement;
  deco: { bush: HTMLImageElement; grass: HTMLImageElement; berries: HTMLImageElement; rock: HTMLImageElement };
};

/**
 * Where things sit inside the images, in source pixels. Measured once when
 * the art was cut; change these with the art.
 */
export const FRAMES = {
  /** The painted landscape: the row where the meadow should meet the play ground (fraction of height). */
  backdropGroundRow: 0.87,
  /** Ground strip: rows above this are grass blades poking up; the play surface is here. */
  groundTopRow: 40,
  /** Plank: width of each rounded, nailed end cap. */
  plankCap: 140,
  /** Trampoline (768 × 300): bed band, springs, and the left leg with its foot. */
  trampolineBed: { x: 8, y: 6, w: 752, h: 88, centerY: 48 },
  trampolineSprings: { x: 104, y: 88, w: 560, h: 118 },
  trampolineLeg: { x: 0, y: 80, w: 104, h: 220 },
  /** Trampoline image scale: metres per source pixel across and down (sprite spans 1.96 m × 0.61 m). */
  trampolineMetres: { x: 1.96 / 768, y: 0.61 / 300 },
};

let art: Art | null = null;

export function getArt(): Art | null {
  return art;
}

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`art failed to load: ${url}`));
    img.src = url;
  });
}

/** Load every image. On any failure the game runs on the code-drawn parts. */
export async function loadArt(): Promise<void> {
  try {
    const [backdrop, ground, red, green, plank, ramp, domino, trampoline, bush, grass, berries, rock] = await Promise.all(
      [backdropUrl, groundUrl, ballRedUrl, ballGreenUrl, plankUrl, rampUrl, dominoUrl, trampolineUrl, bushUrl, grassUrl, berriesUrl, rockUrl].map(load),
    );
    art = {
      backdrop: backdrop!,
      ground: ground!,
      balls: { red: red!, green: green! },
      plank: plank!,
      ramp: ramp!,
      domino: domino!,
      trampoline: trampoline!,
      deco: { bush: bush!, grass: grass!, berries: berries!, rock: rock! },
    };
  } catch (e) {
    console.warn(e);
    art = null;
  }
}
