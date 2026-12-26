# Tensor: the new design

A clickable mockup of the new look. This branch is a reference only: do not merge it.

- Open `tensor.html` in a browser. The bar at the top switches pages and themes.
- `src/page.html` holds the HTML and CSS, with every colour as a CSS variable.
- `src/main.js` holds the 3-D block city, the course pictures and the page behaviour.
- `problems.json` lists the 82 problems on `main` on 2026-12-26 as `[title, difficulty, topic]`.

The learner progress shown is made up. The test run on the Solve page is a demonstration.

To rebuild after a change, pass a checkout that has three.js installed, such as the `slice/sim-engine` branch:

```sh
node docs/design/tensor/src/build.cjs ../path/to/sim-engine
```

The work to build it for real is item P5 in `docs/collab-next.md`.
