import { permanentRedirect } from "next/navigation";

// The film used to live here; it is now the home page's first section (components/FilmPlayer.tsx), so this old
// address sends visitors there.
export default function FilmPage() {
  permanentRedirect("/");
}
