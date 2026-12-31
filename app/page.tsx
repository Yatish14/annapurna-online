import LandingEffects from "@/components/LandingEffects";
import LandingMarkup from "@/components/LandingMarkup";
import "./landing.css";
import "./film.css"; // the footer's model credits (.film-credits)
import "./promo.css";

export default function HomePage() {
  return (
    <>
      <LandingMarkup />
      <LandingEffects />
    </>
  );
}
