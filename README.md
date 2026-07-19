# SynthSplat

An audio-reactive Gaussian-splat viewer prepared for Git-connected Cloudflare Pages deployment. The repository contains no splat binaries: Pages serves the application, while a same-origin Pages Function streams the private assets from the `synthsplat-assets` R2 bucket.

## R2 object layout

Upload the assets with these exact keys:

```text
gaussian/point_cloud_1.ply
gaussian/candy.spz
gaussian/jungle.spz
gaussian/mushroom.spz
gaussian/techno.spz
```

The account S3 endpoint is:

```text
https://552f4147377920f7d0b031b6a89bdcaa.r2.cloudflarestorage.com
```

That endpoint is for authenticated S3 tools. It is intentionally not embedded in browser code. Pages accesses the bucket through the `SPLATS` R2 binding, and the browser requests same-origin paths such as `/gaussian/candy.spz`.

## Local development

Install dependencies, build, and start Pages development:

```bash
npm install
npm run build
npx wrangler pages dev dist
```

Open the URL Wrangler prints. Wrangler uses a local R2 simulation by default, so the UI will load but worlds require the five expected objects in the simulated `SPLATS` bucket. To test against the real bucket, add `"remote": true` to the R2 binding only in a deliberate development configuration.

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
