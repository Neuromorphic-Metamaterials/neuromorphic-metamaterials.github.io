# Neuromorphic Metamaterials: group website

Plain static site. No build step, no external dependencies (fonts are self-hosted).

```
index.html  research.html  publications.html  people.html  network.html  funding.html  join.html  music.html
css/site.css      palette, type, layout (variables at the top)
js/fields.js      the three live background simulations
fonts/            DM Sans (SIL Open Font License, see fonts/OFL-*.txt)
assets/           favicon, people photos (assets/people/)
.nojekyll         tells GitHub Pages to serve files as-is
```

## Live backgrounds

Every page header runs one of five live fields, chosen at random on each page load and never the same
twice in a row:

- `ice`: square artificial spin ice, Metropolis dynamics, emergent monopoles. Pointer writes domains.
- `lasers`: random network laser on a Gabriel-graph waveguide mesh with a pixelated (DMD-style) pump and
  saturable gain. Pointer pumps the network.
- `kan`: physical Kolmogorov-Arnold network; each edge is a heterogeneous nonlinear device curve, retuned
  by random perturbations. Pointer drives the nodes.

Each field draws into an offscreen buffer; the runner adds persistence, bloom, scanlines, grain and a
vignette. The `look` object in each field sets its bloom and persistence.

- `kantask`: a small Kolmogorov-Arnold network [2, 5, 1] learning a 2D classification live in the browser.
  Clicking adds a yellow or blue point; retrain and new points are under the caption.
- `digits`: the network laser in drawing mode. Strokes become the pump pattern; a small perceptron
  (64-96-10, trained offline on the scikit-learn 8x8 handwritten digits, stroke-rendered font digits and
  synthetic mouse-drawn digits,
  weights inline in `js/fields.js`) reads them. Not picked at random on touch screens, since drawing
  would fight page scrolling; it can still be chosen from the list.

- `fluid`: incompressible Navier-Stokes stirred by the pointer, stepped either by a real solver or by a
  learned KAN stencil (neural-cellular-automaton style) trained on that solver. Training code in `tools/`.

The first page of a visit shows only `ice`, `lasers` or `kan`; the others join once you move around the site.

Force one with `?field=ice`, `lasers`, `kan`, `kantask`, `digits` or `fluid` on any page URL. Parameters sit at the top of
each `make...()` function in `js/fields.js`. Users with reduced motion enabled get a still frame.

## Publish on GitHub Pages (free)

1. Create a **public** repository, e.g. `neuromorphic-metamaterials`.
2. Upload the contents of this folder to the repository root (drag and drop on the repo page works).
3. Settings > Pages > Build and deployment: Source *Deploy from a branch*, Branch `main`, folder `/ (root)`.
4. The site appears at `https://<username>.github.io/neuromorphic-metamaterials/` within a minute or two.

For a shorter address, create a GitHub organisation and name the repo `<org>.github.io`.
A custom domain can be added later under Settings > Pages.

## Editing

The header and footer are repeated in each page; change them in all five files.

- People: copy an `<li>` in `people.html`. Photo for the PI: replace the `.photo` div with
  `<img class="photo" src="assets/people/jack.jpg" alt="Jack Gartside">` (portrait, 4:5).
- Publications: copy an `<li>` (or a whole `.pub-year` block) in `publications.html`. The three papers on
  the home page are listed separately in `index.html`.

## Placeholders to replace

- `your.email@imperial.ac.uk` (footer on every page, people, join)
- Google Scholar and ORCID links (`href="#"`)
- Paper links and author lists
- Member names and topics

## Team pages (for group members)

Everyone has their own page at `team/<your-name>.html`, filled in from one file: `team/<your-name>/profile.md`.
You only ever edit that file and upload things to your own folder.

1. Ask Jack to add you to the GitHub organisation (write access).
2. Open `team/<your-name>/profile.md` on GitHub, click the pencil icon, edit, then **Commit changes**.
   The note at the top of the file explains every field. It is invisible on the site.
3. Upload your photo, CV and any images (art, project pictures) into `team/<your-name>/`
   with **Add file > Upload files**. Replace `photo.jpg` to change your photo.
4. Your papers appear automatically if `paper_name` matches how your name is written in author lists.
   The paper list itself lives in `data/papers.json` (Jack maintains it).

New member: copy an existing `team/<name>.html` and `team/<name>/` folder, rename both to the new slug,
change `data-slug="..."` inside the .html file, edit the new profile.md, and add a card to `people.html`.


## Network page (network.html)
Collaborators are listed in `build/network.py` (name, affiliation, link, region). To add a photo, put an
image at `assets/network/<slug>.jpg` (for example `assets/network/tom-hayward.jpg`); the initials tile is
replaced automatically. Without the generator, edit the cards in network.html directly.
