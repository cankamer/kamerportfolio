# Kamer Can, portfolio

The source of [cankamer.com](https://www.cankamer.com/): a single page about my work on Haneko, CASMarine
and my own projects. An eight-wire ribbon cable writes "kamer" at the top; each wire then leads to its own section.

Plain HTML, CSS and JavaScript built with [Vite](https://vite.dev). The cable is drawn with WebGL2, without a library.
The page is in Turkish on devices set to Turkish and in English on all others.

```bash
npm install
npm run dev      # http://localhost:5190
npm run build    # static site in dist/
```

## Where things are

| Path | What |
|---|---|
| `index.html` | The page and its sections |
| `src/content.js` | All text, in English and Turkish |
| `src/plan.js` | The route of every wire on the page |
| `src/wire/` | Draws the wires |
| `src/stages/` | The interactive parts: underwater scene, circuit board, plug |
| `src/cv.js`, `tools/cv.mjs` | CV text and the script that prints it to PDF |
| `public/` | Pictures, board drawings and the CV files |

Vercel publishes the `main` branch (`vercel.json`).
