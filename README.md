# SynthSplat
![Project Screenshot](ss_city.png)


An audio-reactive Gaussian-splat viewer prepared for Git-connected Cloudflare Pages deployment. The repository contains no splat binaries: Pages serves the application, while a same-origin Pages Function streams the private assets from the `synthsplat-assets` R2 bucket.

## R2 object layout

Upload the assets with these exact keys:

```text
gaussian/point_cloud_1.ply
gaussian/candy.spz
gaussian/jungle.spz
gaussian/mushroom.spz
gaussian/techno.spz
worlds/rotheworld-audio/world.spz
worlds/fall-in-love-music-video/world.spz
worlds/hardx-official-audio/world.spz
worlds/yaego-ku-ka-ketamina/world.spz
```

The `worlds/` keys keep the `preprocess/worlds/<slug>/world.spz` folder layout (so the whole
`preprocess/worlds/` directory can be uploaded as-is); `functions/worlds/[[asset]].js` maps the
viewer's short world names to these R2 keys.

The account S3 endpoint is:

```text
https://552f4147377920f7d0b031b6a89bdcaa.r2.cloudflarestorage.com
```

That endpoint is for authenticated S3 tools. It is intentionally not embedded in browser code. Pages accesses the bucket through the `SPLATS` R2 binding, and the browser requests same-origin paths such as `/gaussian/candy.spz` and `/worlds/aerotheworld.spz`.

## Local development

Install dependencies, create the self-contained local build, and start the local viewer:

```bash
npm install
npm run dev:local
```

Open the URL Wrangler prints. This builds into the ignored `local/` directory and copies
the generated worlds from `preprocess/worlds`, so local viewing does not depend on R2.

To create the local files without starting the server, run `npm run build:local`.
The Cloudflare/live build remains separate: `npm run build:live` (or the existing
`npm run build`) writes to `dist/`.

## Cloudflare Pages Git integration

Push this repository to GitHub or GitLab, then in Cloudflare:

1. Open **Workers & Pages → Create application → Pages → Connect to Git**.
2. Select this repository and use `main` as the production branch.
3. Set the build command to `npm run build`.
4. Set the build output directory to `dist`.
5. Keep the root directory at the repository root.
6. Confirm the R2 binding is named `SPLATS` and targets `synthsplat-assets` for both production and preview.
7. Deploy. Future pushes to `main` will trigger production builds.

## Audio

Choose a microphone or audio interface in the viewer and click **Enable audio**. On macOS, Spotify can be routed through BlackHole:

```bash
brew install blackhole-2ch
```

Use a Multi-Output Device for macOS playback, then select **BlackHole 2ch**—not the Multi-Output Device—as the viewer's input.

## Worlds

Use the HUD selector to crossfade among Main, Candy, Jungle, Mushroom, and Techno. All worlds share the same audio-reactive displacement, genre/mood palette, chroma gating, glow, and sparkle effects.

## Source

The viewer uses Three.js, Spark, Meyda, Essentia.js, and TensorFlow.js. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for attribution.



## how it works

### part 1: preprocess your setlist

The preprocessing pipeline turns a Rekordbox collection into one classified, generated
Marble world per song. Note that the songs you'd like to analyze must be downloaded somewhere locally (as per Rekordbox collection export convention) and that you can (and probably should) delete songs you will not be using. Rekordbox XML is currently the supported setlist input; see the
[Rekordbox XML format reference](./rekordbox_xml_format_list.pdf) and
[`preprocess/yaego_others_sample.xml`](./preprocess/yaego_others_sample.xml) for examples.

#### 1. Set up Python

The project uses a dedicated Python 3.11 Conda environment:

```powershell
conda create --name synthsplat-preprocess python=3.11 pip -y
conda activate synthsplat-preprocess
python -m pip install -r preprocess/requirements.txt
```

The core dependencies are librosa, NumPy, SoundFile, SciPy, and ONNX Runtime. Native
`essentia-tensorflow` wheels are not published for Windows, so the classifier reproduces
Essentia's MusiCNN feature extractor in NumPy/SciPy and runs the official model through
ONNX Runtime.

Place the official model and metadata at:

```text
preprocess/models/msd-musicnn-1.onnx
preprocess/models/msd-musicnn-1.json
```

They are available from the
[Essentia MSD auto-tagging model directory](https://essentia.upf.edu/models/autotagging/msd/).

#### 2. Export and classify the collection

Each Rekordbox `TRACK` entry must contain a local `file://` location that resolves to its
audio file. Run the offline classifier with:

```powershell
python preprocess/analyze_setlist.py preprocess/yaego_others_sample.xml `
  --classification-only `
  --musicnn-model preprocess/models/msd-musicnn-1.onnx `
  --output preprocess/yaego_others_analysis.json
```

The parser preserves track name, artist, duration, Rekordbox BPM/key, tempo markers, and
source location. MusiCNN analyzes the complete track as a sequence of roughly three-second
patches, averages the predictions, and adds:

```json
{
  "classification": {
    "genre": { "label": "electronic", "confidence": 0.55 },
    "mood": { "label": "party", "confidence": 0.02 },
    "instrument": { "label": "female vocalists", "confidence": 0.02 },
    "top_tags": [
      { "label": "electronic", "confidence": 0.55 },
      { "label": "electro", "confidence": 0.28 },
      { "label": "dance", "confidence": 0.19 }
    ]
  }
}
```

Missing audio is marked `audio-missing` without aborting the collection. Use
`--metadata-only` when only the Rekordbox data needs to be converted. Omitting
`--classification-only` also computes tempo, beat times, RMS, spectral descriptors, and
chroma.

#### 3. Build one Marble prompt per song

[`preprocess/generate_marble_worlds.py`](./preprocess/generate_marble_worlds.py) combines
each classification with [`style_ref/prompt.txt`](./style_ref/prompt.txt). Genre, mood,
instrumentation, confidences, and the five strongest tags are placed first in the prompt
and mapped to scene architecture, density, spatial rhythm, and accent colors. The base
style specification is compacted behind those song-specific instructions so the final
prompt remains within Marble's 2,000-character limit.

The same normalized classification object is hashed with SHA-256 to select a deterministic
reference image from `style_ref/imgs`. The same analysis therefore selects the same image;
different songs usually select different references. A fixed image can be supplied with
`--reference-image`, and `--text-only` disables image conditioning.

Preview every API payload without using credits:

```powershell
python preprocess/generate_marble_worlds.py `
  preprocess/yaego_others_analysis.json `
  --output preprocess/marble_requests.json
```

#### 4. Generate and download the worlds

Create a World Labs API key and store it in the ignored `.env` file:

```dotenv
MARBLE_API=your-api-key
```

Then submit one paid Marble request per song, wait for completion, and download the assets:

```powershell
python preprocess/generate_marble_worlds.py `
  preprocess/yaego_others_analysis.json `
  --submit `
  --wait `
  --download-assets
```

Marble accepts a local reference image and text in the same request. The script uploads
each distinct selected image once, reuses its media asset ID, and creates a private
`marble-1.1` world for every track. Completed assets are organized as:

```text
preprocess/worlds/<song-slug>/
|-- world.spz
|-- panorama.png
|-- thumbnail.png
`-- world.json
```

`world.spz` is the full-resolution Gaussian splat consumed by the web viewer. `world.json`
retains the Marble world ID, hosted viewer URL, submitted prompt, tags, and asset URLs.
More focused command documentation is available in [`preprocess/README.md`](./preprocess/README.md).

### part 2: live viewing

The live viewer is intentionally divided by ownership and responsibility:

- [`viewer/index.html`](./viewer/index.html) contains markup, styling, controls, and the
  browser import map. It does not contain application or shader implementation code.
- [`viewer/splat_render.js`](./viewer/splat_render.js) contains SynthSplat's Spark renderer,
  world loading/crossfades, audio-to-uniform mapping, camera controls, panorama capture,
  and shader composition.
- [`viewer/morph.js`](./viewer/morph.js) is the boundary for shader primitives adapted from
  [3DGS MorphLab](https://github.com/VibrantNebula/3DGS_Morphlab). It exports twist and
  multi-emitter deformation, fractal breathing, 35 additional tessellation fields, the
  shared palette/offset functions, and the CPU-side volumetric-kaleidoscope layout from
  MorphLab revision `6fa766a`.
- [`viewer/audio-analysis.js`](./viewer/audio-analysis.js) and
  [`viewer/audio-worklet.js`](./viewer/audio-worklet.js) capture audio and calculate the
  fast features that drive shader uniforms.

`splat_render.js` supplies generic audio routing to every shader mode: bass and RMS control
displacement, mids and highs alter spatial frequency and color intensity, beat events step
effect progress, and mids/bass drive twist strength. Treble can increase the active twist
emitter count. Fractal breathing remains the default.

Until the Phase 3 controls are built, effects can be tested from the browser console:

```js
synthSplatMorph.effects
synthSplatMorph.setEffect("fractalTruchetMaze")
synthSplatMorph.setEffect("flowerOfLifeLattice")
synthSplatMorph.setEffect("twist")
synthSplatMorph.configure({ axis: "y", emitterCount: 4, displacement: 0.3 })
synthSplatMorph.getState()
```

The volumetric-kaleidoscope layout is ported but intentionally not selectable yet: unlike
shader deformation, it duplicates and transforms scene instances. It will be connected
after the world manager can share one loaded splat asset safely between those instances.
The Phase 3 UI should be generated from effect metadata rather than adding bespoke HTML
for every effect.

- fixed camera path input?
