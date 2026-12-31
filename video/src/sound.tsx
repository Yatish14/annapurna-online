// The soundtrack: the music under the whole video, and a helper that plays an effect at a frame of a scene.
// The sounds themselves are made by audio.mjs (npm run audio) into src/audio/.
import { Audio, Sequence } from "remotion";
import chime from "./audio/chime.wav";
import coins from "./audio/coins.wav";
import key from "./audio/key.wav";
import music from "./audio/music.wav";
import plane from "./audio/plane.wav";
import pop from "./audio/pop.wav";
import road from "./audio/road.wav";
import tick from "./audio/tick.wav";
import note0 from "./audio/note0.wav";
import note1 from "./audio/note1.wav";
import note2 from "./audio/note2.wav";
import note3 from "./audio/note3.wav";

export const SOUND = { chime, coins, key, plane, pop, road, tick };

/** The soft notes that mark scene changes, stepping through the chord. */
export const NOTES = [note0, note1, note2, note3];

export const Music = () => <Audio src={music} volume={0.5} />;

/** Plays one sound effect `at` frames into the current scene. */
export const Sfx = ({ src, at, volume = 0.6 }: { src: string; at: number; volume?: number }) => (
  <Sequence from={at} layout="none">
    <Audio src={src} volume={volume} />
  </Sequence>
);
