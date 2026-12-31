// The promo in two shapes, from the same scenes: wide for laptops and desktops, tall for phones and upright tablets.
import { Composition } from "remotion";
import { DURATION, FPS, Promo } from "./Promo";

export const Root = () => (
  <>
    <Composition id="PromoWide" component={Promo} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Composition id="PromoTall" component={Promo} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} />
  </>
);
