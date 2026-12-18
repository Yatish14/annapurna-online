// "3D credits": who made the downloaded models, textures and sky the film is built from. The Sketchfab models are
// shared under licences that ask for their authors to be named (CC Attribution); the Poly Haven ones are free of
// any condition (CC0), but are credited too. The list is copied into public/story/credits.json by
// npm run story:bake from what npm run story:assets downloaded.
import credits from "@/public/story/credits.json";

type Credit = { name: string; author: string; licence: string; source: string; url: string; kind: string };

const KINDS: [kind: string, title: string][] = [
  ["model", "Models"],
  ["texture", "Textures"],
  ["sky", "Sky"],
];

export default function Credits() {
  const list = credits as Credit[];
  return (
    // <details> opens and closes by itself (no JavaScript): the summary line is the button
    <details className="story-credits">
      <summary>3D credits</summary>
      <div className="story-credits-body">
        {KINDS.map(([kind, title]) => {
          const items = list.filter((c) => c.kind === kind);
          if (items.length === 0) return null;
          return (
            <section key={kind}>
              <h3>{title}</h3>
              <ul>
                {items.map((c) => (
                  <li key={c.url}>
                    <a href={c.url} target="_blank" rel="noopener noreferrer">
                      {c.name}
                    </a>{" "}
                    by {c.author} · {c.licence}, {c.source}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </details>
  );
}
