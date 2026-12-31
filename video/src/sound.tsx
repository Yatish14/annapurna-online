// The promo's soundtrack: the music and the sound effects, all made by audio.mjs (npm run audio).
import { Audio, Sequence } from "remotion";
import chime from "./audio/chime.wav";
import coins from "./audio/coins.wav";
import firework0 from "./audio/firework0.wav";
import firework1 from "./audio/firework1.wav";
import key from "./audio/key.wav";
import music from "./audio/music.wav";
import newyear from "./audio/newyear.wav";
import note0 from "./audio/note0.wav";
import note1 from "./audio/note1.wav";
import note2 from "./audio/note2.wav";
import note3 from "./audio/note3.wav";
import plane from "./audio/plane.wav";
import pop from "./audio/pop.wav";
import road from "./audio/road.wav";
import tick from "./audio/tick.wav";

export const SOUND = { chime, coins, key, newyear, plane, pop, road, tick };

/** The soft notes that mark scene changes, stepping through the chord. */
export const NOTES = [note0, note1, note2, note3];

/** Two firework sounds (a whistle up, a burst, crackling sparks), taken in turn so they don't repeat. */
export const FIREWORKS = [firework0, firework1];

/** The main music, starting `from` frames in (after the New Year greeting's own music, when it's shown). */
export const Music = ({ from = 0 }: { from?: number }) => (
  <Sequence from={from} layout="none">
    <Audio src={music} volume={0.5} />
  </Sequence>
);

/** A sound effect, `at` frames into the scene it sits in. */
export const Sfx = ({ src, at, volume = 0.6 }: { src: string; at: number; volume?: number }) => (
  <Sequence from={at} layout="none">
    <Audio src={src} volume={volume} />
  </Sequence>
);
