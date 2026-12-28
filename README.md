# The Raven Remembered

**From the flow of percepts to the resonating self: a simulation in R with a 3D film**

DOI: [10.5281/zenodo.25717942](https://doi.org/10.5281/zenodo.25717942)

Edward F. Hillenaar (ORCID [0000-0001-7369-1242](https://orcid.org/0000-0001-7369-1242)). Second companion film to the doctoral thesis *The Resonating Self*. It follows *The Flight of the Raven* ([10.5281/zenodo.25693690](https://doi.org/10.5281/zenodo.25693690)).

**[Watch the film in your browser](https://edwardhill15.github.io/raven-remembered/)** (rotate, zoom, stop; English and Dutch)

![Four moments from the film](figures/figure_raven_remembered.jpg)

| File | What it is |
|:--|:--|
| `rtc_raven_memory.html` | The film. One file, works without internet; English and Dutch; rotate, zoom, stop |
| `rtc_raven_memory.mp4` | The same film as a video of about two minutes, without sound |
| `rtc_raven_memory.R` | The programme that computes everything and writes the HTML file |
| `raven_viewer/` | The part that draws in 3D, needed by the R programme |
| `docs/model.md` | The equations, what is set and what is computed, the results and the limits |
| `figures/` | Four moments from the film |

R 4.1 or later and the package `jsonlite`. Keep `raven_viewer` next to the script and use *Source* in RStudio. Computing takes a few minutes.

If you have changed `raven_viewer/viewer_source.js`, bundle it with three.js (version 0.188) as `viewer.min.js`:

```
npm install three@0.188 esbuild
npx esbuild raven_viewer/viewer_source.js --bundle --minify --format=iife --charset=ascii --outfile=raven_viewer/viewer.min.js
```

All constants were chosen by hand. The simulation contains no neural, behavioural or clinical data. The programme and the film were developed by the author with the assistance of an AI system (Claude, Anthropic), which wrote the code. Programmes: MIT. Film, figures and texts: CC BY 4.0. The film uses [three.js](https://threejs.org) (MIT).

## Citation

Hillenaar, E. F. (2026). *The raven remembered: From the flow of percepts to the resonating self* [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25717942

This DOI always leads to the latest version. Each version also has a DOI of its own, which is given on Zenodo. See also `CITATION.cff`.

The film is described in: Hillenaar, E. F. (2026). *From the flow of percepts to the resonating self: Memory, word, and dream in a process model of conscious experience* [Working paper]. Zenodo. https://doi.org/10.5281/zenodo.25718227. Web edition: https://the-resonating-self.netlify.app/raven-remembered/
