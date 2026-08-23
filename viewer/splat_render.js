import * as THREE from "three";
import { SparkRenderer, SplatMesh, dyno } from "@sparkjsdev/spark";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { AudioAnalysis } from "./audio-analysis.js?v=2";
import { MORPH_EFFECT_DEFINITIONS, morphLabModeId, morphLabShaderFunctions } from "./morph.js";

// ---------- selectable splat worlds ----------
//   url:  splat file
//   flip: file is Z-up, rotate to Y-up (the Blender-exported PLY needs this)
//   y:    vertical offset to align worlds
//   ctr:  point (raw splat coords, before flip/offset) the audio pulses stay
//         centered on — set per world or the bass "breathing" drifts sideways
const WORLDS = {
  "default":      { label: "Main",                   url: "/gaussian/point_cloud_1.ply", flip: true,  y: 0,    ctr: [8.342, 8.314, 1.009] },
  "jungle":       { label: "Jungle",                 url: "/gaussian/jungle.spz",       flip: false, y: -1.5, ctr: [0, 0, 0] },
  "mushroom":     { label: "Mushroom",               url: "/gaussian/mushroom.spz",     flip: false, y: -1.5, ctr: [0, 0, 0] },
  "candy":        { label: "Candy",                  url: "/gaussian/candy.spz",        flip: false, y: -1.5, ctr: [0, 0, 0] },
  "techno":       { label: "Techno",                 url: "/gaussian/techno.spz",       flip: false, y: -1.5, ctr: [0, 0, 0] },
  "aerotheworld": { label: "ÆROTHEWORLD",            url: "/worlds/aerotheworld.spz",   flip: false, y: -1.5, ctr: [0, 0, 0] },
  "fall-in-love": { label: "fall in love",           url: "/worlds/fall-in-love.spz",   flip: false, y: -1.5, ctr: [0, 0, 0] },
  "hardx":        { label: "HARDX",                  url: "/worlds/hardx.spz",          flip: false, y: -1.5, ctr: [0, 0, 0] },
  "ketamina":     { label: "yaego, kučka - ketamina", url: "/worlds/ketamina.spz",       flip: false, y: -1.5, ctr: [0, 0, 0] },
};
const XFADE_SECONDS = 8;
const PRELOAD_ALL = false;  // generated song worlds are ~30 MB each; load them on selection

// ---------- renderer / scene ----------
const app = document.getElementById("app");
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d10);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.02, 2000);
camera.position.set(0, 0, 0);
camera.lookAt(0, 0, -1);

const spark = new SparkRenderer({ renderer });
scene.add(spark);

// ---------- audio-reactive fractal shader (Spark dyno graph) ----------
// Per-splat uniforms updated every frame from the mic FFT.
const animateT   = dyno.dynoFloat(0);
const uBass      = dyno.dynoFloat(0);
const uMid       = dyno.dynoFloat(0);
const uTreble    = dyno.dynoFloat(0);
const uVolume    = dyno.dynoFloat(0);
const uIntensity = dyno.dynoFloat(0.35);  // master reactivity
// adjustable shader options (driven by sliders below)
const uBassAmt   = dyno.dynoFloat(0.70);
const uMidAmt    = dyno.dynoFloat(1.5);
const uTrebleAmt = dyno.dynoFloat(0.56);
const uWaveFreq  = dyno.dynoFloat(0.89);
const uColorAmt  = dyno.dynoFloat(0.85);
const uSparkleAmt= dyno.dynoFloat(0.35);
const uSpeed     = dyno.dynoFloat(1.15);
const uChromaThreshold = dyno.dynoFloat(0.45);
const uLowColorGate = dyno.dynoFloat(0);
const uMidColorGate = dyno.dynoFloat(0);
const uSparkleColorGate = dyno.dynoFloat(0);
// color options
const uMidColor     = dyno.dynoVec3(new THREE.Vector3(0.55, 0.25, 0.9));
const uBassColor    = dyno.dynoVec3(new THREE.Vector3(0.15, 0.4, 1.0));
const uSparkleColor = dyno.dynoVec3(new THREE.Vector3(1.0, 1.0, 1.0));
const uMoodColor    = dyno.dynoVec3(new THREE.Vector3(0.25, 0.35, 0.65));
const uMoodColorAmt = dyno.dynoFloat(0.25);

// MorphLab state is shared by the shader, UI, and optional developer API.
const uMorphMode = dyno.dynoInt(morphLabModeId("fractalBreathing"));
const uMorphProgress = dyno.dynoFloat(0);
const uMorphRadius = dyno.dynoFloat(50);
const uMorphFrequency = dyno.dynoFloat(1.8);
const uMorphDisplacement = dyno.dynoFloat(0.18);
const uMorphColorIntensity = dyno.dynoFloat(0.35);
const uTwistAxis = dyno.dynoInt(1);
const uTwistEmitterCount = dyno.dynoFloat(3);
const uTwistEmitterRadius = dyno.dynoFloat(8);
const uTwistFalloff = dyno.dynoFloat(2);
const uTwistInfluenceRadius = dyno.dynoFloat(30);
const uTwistStrength = dyno.dynoFloat(0);
const morphState = {
  effect: "fractalBreathing",
  radius: 50,
  frequency: 1.8,
  displacement: 0.18,
  colorIntensity: 0.35,
  twistAxis: 1,
  emitterCount: 3,
  emitterRadius: 8,
  falloff: 2,
  influenceRadius: 30,
  twistStrength: 0.22,
  audioReactive: true,
  audioAmount: 1,
  progress: 0,
};
const MORPH_DEFAULTS = Object.freeze({ ...morphState });
let morphBeatProgress = 0;
let syncMorphUi = () => {};

function syncMorphConfig() {
  uMorphRadius.value = morphState.radius;
  uMorphFrequency.value = morphState.frequency;
  uMorphColorIntensity.value = morphState.colorIntensity;
  uTwistAxis.value = morphState.twistAxis;
  uTwistEmitterCount.value = morphState.emitterCount;
  uTwistEmitterRadius.value = morphState.emitterRadius;
  uTwistFalloff.value = morphState.falloff;
  uTwistInfluenceRadius.value = morphState.influenceRadius;
  if (!morphState.audioReactive) {
    uMorphProgress.value = morphState.progress;
    uMorphDisplacement.value = morphState.displacement;
    uTwistStrength.value = morphState.twistStrength;
  }
}

function setMorphEffect(name) {
  if (name === "volumetricKaleidoscope") {
    throw new Error("volumetricKaleidoscope is ported as a layout primitive but requires multi-instance world integration");
  }
  uMorphMode.value = morphLabModeId(name);
  morphState.effect = name;
  syncMorphUi();
}

// Developer surface for MIDI mappings and scripted performances.
window.synthSplatMorph = Object.freeze({
  effects: MORPH_EFFECT_DEFINITIONS.map(item => ({ ...item, mode: morphLabModeId(item.name) })),
  setEffect: setMorphEffect,
  configure(values = {}) {
    const axes = { x: 0, y: 1, z: 2, xyz: 3 };
    for (const key of ["radius", "frequency", "displacement", "colorIntensity", "emitterCount", "emitterRadius", "falloff", "influenceRadius", "twistStrength", "audioAmount", "progress"])
      if (Number.isFinite(values[key])) morphState[key] = values[key];
    if (typeof values.audioReactive === "boolean") morphState.audioReactive = values.audioReactive;
    if (values.axis in axes) morphState.twistAxis = axes[values.axis];
    syncMorphConfig();
    syncMorphUi();
  },
  getState: () => ({ ...morphState }),
});

// same audio-reactive shader for every world; each mesh gets its own fade
// (crossfade opacity) and ctr (pulse centroid) uniforms
function buildWorldModifier(uFade, uCtr) {
  return dyno.dynoBlock(
  { gsplat: dyno.Gsplat },
  { gsplat: dyno.Gsplat },
  ({ gsplat }) => {
    const d = new dyno.Dyno({
      inTypes: {
        gsplat: dyno.Gsplat, t: "float",
        bass: "float", mid: "float", treble: "float", volume: "float", intensity: "float",
        bassAmt: "float", midAmt: "float", trebleAmt: "float",
        waveFreq: "float", colorAmt: "float", sparkleAmt: "float", speed: "float",
        midColor: "vec3", bassColor: "vec3", sparkleColor: "vec3",
        fade: "float", worldCtr: "vec3",
        moodColor: "vec3", moodColorAmt: "float", chromaThreshold: "float",
        lowColorGate: "float", midColorGate: "float", sparkleColorGate: "float",
        morphMode: "int", morphProgress: "float", morphRadius: "float",
        morphFrequency: "float", morphDisplacement: "float", morphColorIntensity: "float",
        twistAxis: "int", twistEmitterCount: "float", twistEmitterRadius: "float",
        twistFalloff: "float", twistInfluenceRadius: "float", twistStrength: "float",
      },
      outTypes: { gsplat: dyno.Gsplat },
      globals: () => [
        dyno.unindent(`
          vec3 hash3(vec3 p) {
            return fract(sin(vec3(
              dot(p, vec3(127.1, 311.7, 74.7)),
              dot(p, vec3(269.5, 183.3, 246.1)),
              dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
          }
          mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
          ${morphLabShaderFunctions()}
        `),
      ],
      statements: ({ inputs, outputs }) => dyno.unindentLines(`
        ${outputs.gsplat} = ${inputs.gsplat};

        vec3 c      = ${inputs.gsplat}.center;
        vec3 scales = ${inputs.gsplat}.scales;
        vec4 rgba   = ${inputs.gsplat}.rgba;
        vec3 col    = rgba.rgb;

        float bass   = ${inputs.bass};
        float mid    = ${inputs.mid};
        float treble = ${inputs.treble};
        float volume = ${inputs.volume};
        float amp    = ${inputs.intensity};
        float t      = ${inputs.t} * ${inputs.speed};
        float volumeDrive = clamp(volume, 0.0, 1.0);

        // scene centroid (raw splat coords, per world) so pulses stay in place
        vec3 ctr = ${inputs.worldCtr};
        vec3 rel  = c - ctr;
        float dist = length(rel);
        vec3 dir = dist > 1e-4 ? rel / dist : vec3(0.0);
        float wf = ${inputs.waveFreq};

        // --- LOWS: breathing SCALE about the centroid (pulse in place) ---
        float grow = bass * ${inputs.bassAmt} * amp * volumeDrive;
        c = ctr + rel * (1.0 + 0.18 * grow);

        // --- MIDS: concentric radial ripples (net-zero translation) ---
        float ripple = sin(dist * wf * 3.0 - t * 3.0);
        c += dir * ripple * mid * ${inputs.midAmt} * amp * volumeDrive;

        // --- HIGHS: per-splat shimmer / jitter (already localized) ---
        vec3 n = hash3(floor(c * 3.0)) * 2.0 - 1.0;
        c += n * treble * ${inputs.trebleAmt} * amp * volumeDrive * (0.5 + 0.5 * sin(t * 30.0));

        // --- MorphLab effect layer ---
        // Audio updates the controls, while the shader library remains an
        // upstream-derived, input-agnostic module.
        float morphField = 0.0;
        float weightedField = 0.0;
        if (${inputs.morphMode} == 1) {
          vec3 twistPivot = morphLabNearestEmitterPivot(
            c, ctr, ${inputs.twistAxis}, ${inputs.twistEmitterCount}, ${inputs.twistEmitterRadius}
          );
          c = morphLabApplyAxisTwist(
            c, twistPivot, ${inputs.twistAxis}, ${inputs.twistStrength},
            ${inputs.twistInfluenceRadius}, ${inputs.twistFalloff}
          );
        } else if (${inputs.morphMode} == 4) {
          vec3 morphP = c - ctr;
          float safeRadius = max(${inputs.morphRadius}, 0.0001);
          float radialFalloff = 1.0 - smoothstep(safeRadius * 0.35, safeRadius, length(morphP));
          float phase = ${inputs.morphProgress} * 6.28318530718 + t * 0.45;
          morphField = morphLabFractalBreathField(morphP / safeRadius, phase, ${inputs.morphFrequency});
          weightedField = morphField * radialFalloff;
          c += morphLabFractalBreathOffset(
            morphP, weightedField, phase, ${inputs.morphDisplacement}, ${inputs.morphFrequency}
          );
          col = mix(col, morphLabPalette(morphField + length(morphP) * 0.13 + ${inputs.morphProgress} * 0.75),
            ${inputs.morphColorIntensity} * weightedField);
        } else if (${inputs.morphMode} >= 5 && ${inputs.morphMode} <= 39) {
          vec3 morphP = c - ctr;
          float safeRadius = max(${inputs.morphRadius}, 0.0001);
          float radialFalloff = 1.0 - smoothstep(safeRadius * 0.45, safeRadius, length(morphP));
          float phase = ${inputs.morphProgress} * 6.28318530718 + t * 0.35;
          morphField = morphLabTessellationField(
            ${inputs.morphMode}, morphP / safeRadius, phase, ${inputs.morphFrequency}
          );
          weightedField = morphField * radialFalloff;
          c += morphLabTessellationOffset(
            morphP, weightedField, phase, ${inputs.morphDisplacement}, ${inputs.morphFrequency}
          );
          col = mix(col, morphLabPalette(morphField + ${inputs.morphProgress} + float(${inputs.morphMode}) * 0.11),
            ${inputs.morphColorIntensity} * weightedField);
        }

        // --- color reaction ---
        col = mix(col, ${inputs.moodColor}, clamp(${inputs.moodColorAmt} * weightedField, 0.0, 0.7));
        float lowGate = smoothstep(${inputs.chromaThreshold}, ${inputs.chromaThreshold} + 0.18, ${inputs.lowColorGate});
        float midGate = smoothstep(${inputs.chromaThreshold}, ${inputs.chromaThreshold} + 0.18, ${inputs.midColorGate});
        float highGate = smoothstep(${inputs.chromaThreshold}, ${inputs.chromaThreshold} + 0.18, ${inputs.sparkleColorGate});
        col += ${inputs.midColor} * morphField * mid * ${inputs.colorAmt} * midGate;
        col += ${inputs.bassColor} * bass * 0.5 * ${inputs.colorAmt} * lowGate;
        float sparkle = step(0.9, hash3(floor(c * 5.0) + floor(t * 20.0)).x)
          * treble * ${inputs.sparkleAmt} * highGate;
        col = mix(col, ${inputs.sparkleColor}, clamp(sparkle, 0.0, 1.0));

        ${outputs.gsplat}.center = c;
        ${outputs.gsplat}.rgba   = vec4(col, rgba.a * ${inputs.fade});   // crossfade opacity
        ${outputs.gsplat}.scales = scales * (1.0 + bass * 0.3 * amp * volumeDrive + sparkle * 1.5);
      `),
    });

    gsplat = d.apply({
      gsplat, t: animateT,
      bass: uBass, mid: uMid, treble: uTreble, volume: uVolume, intensity: uIntensity,
      bassAmt: uBassAmt, midAmt: uMidAmt, trebleAmt: uTrebleAmt,
      waveFreq: uWaveFreq, colorAmt: uColorAmt, sparkleAmt: uSparkleAmt, speed: uSpeed,
      midColor: uMidColor, bassColor: uBassColor, sparkleColor: uSparkleColor,
      fade: uFade, worldCtr: uCtr,
      moodColor: uMoodColor, moodColorAmt: uMoodColorAmt,
      chromaThreshold: uChromaThreshold, lowColorGate: uLowColorGate,
      midColorGate: uMidColorGate, sparkleColorGate: uSparkleColorGate,
      morphMode: uMorphMode, morphProgress: uMorphProgress, morphRadius: uMorphRadius,
      morphFrequency: uMorphFrequency, morphDisplacement: uMorphDisplacement,
      morphColorIntensity: uMorphColorIntensity,
      twistAxis: uTwistAxis, twistEmitterCount: uTwistEmitterCount,
      twistEmitterRadius: uTwistEmitterRadius, twistFalloff: uTwistFalloff,
      twistInfluenceRadius: uTwistInfluenceRadius, twistStrength: uTwistStrength,
    }).gsplat;
    return { gsplat };
  }
  );
}

// ---------- world manager: load, cache, crossfade ----------
const FLIP_Q = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];   // Z-up → Y-up (-90° about X)
const meshCache = new Map();   // url -> { mesh, uFade, world, ready }

function getWorldEntry(world) {
  let entry = meshCache.get(world.url);
  if (entry) return entry;
  const uFade = dyno.dynoFloat(0);
  const uCtr = dyno.dynoVec3(new THREE.Vector3(...world.ctr));
  const mesh = new SplatMesh({ url: world.url });
  mesh.position.y = world.y;
  if (world.flip) mesh.quaternion.set(...FLIP_Q);
  mesh.objectModifier = buildWorldModifier(uFade, uCtr);
  mesh.updateGenerator();
  entry = { mesh, uFade, world, ready: mesh.initialized };
  meshCache.set(world.url, entry);
  return entry;
}

let current = null;                    // fully faded-in world
let fadeFrom = null, fadeTo = null;    // in-flight crossfade pair
let fadeProgress = 0;
let switchToken = 0;

const xfadeEl = document.getElementById("xfade");
const xfadeValEl = document.getElementById("xfadeVal");
const flipEl = document.getElementById("flip");
const worldSelectEl = document.getElementById("worldSelect");
const worldStatusEl = document.getElementById("worldStatus");

function setXfadeUI(x) {
  xfadeEl.value = x;
  xfadeValEl.textContent = Math.round(x * 100) + "%";
}

async function switchWorld(world) {
  const activeUrl = (fadeTo ?? current)?.world.url;
  if (activeUrl === world.url) return;
  const token = ++switchToken;
  const entry = getWorldEntry(world);
  worldStatusEl.textContent = `Loading ${world.label} world…`;
  await entry.ready;                   // splat file downloaded + parsed
  if (token !== switchToken) return;   // superseded by a newer switch
  if (fadeTo) finishFade();            // snap any in-flight fade first
  fadeFrom = current;
  fadeTo = entry;
  fadeProgress = 0;
  entry.uFade.value = 0;
  scene.add(entry.mesh);
  flipEl.checked = !!world.flip;
  worldSelectEl.value = Object.keys(WORLDS).find(key => WORLDS[key] === world) ?? "aerotheworld";
}

function finishFade() {
  fadeTo.uFade.value = 1;
  if (fadeFrom) { fadeFrom.uFade.value = 0; scene.remove(fadeFrom.mesh); }
  current = fadeTo;
  worldStatusEl.textContent = `${current.world.label} world`;
  fadeFrom = null; fadeTo = null;
  setXfadeUI(1);
}

function tickFade(dt) {
  if (!fadeTo) return;
  fadeProgress = Math.min(1, fadeProgress + dt / XFADE_SECONDS);
  const t = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);   // smoothstep
  fadeTo.uFade.value = t;
  if (fadeFrom) fadeFrom.uFade.value = 1 - t;
  setXfadeUI(fadeProgress);
  if (fadeProgress >= 1) finishFade();
}

// slider scrubs an in-flight crossfade (it keeps auto-advancing after)
xfadeEl.addEventListener("input", () => {
  if (fadeTo) fadeProgress = parseFloat(xfadeEl.value);
});

worldSelectEl.addEventListener("change", async event => {
  const previousKey = Object.keys(WORLDS).find(key => WORLDS[key] === (fadeTo ?? current)?.world) ?? "aerotheworld";
  try {
    await switchWorld(WORLDS[event.target.value]);
  } catch (error) {
    console.error("world load error", error);
    worldStatusEl.textContent = "World failed to load";
    worldSelectEl.value = previousKey;
  }
});

// flip toggle applies to the world being shown (or faded in)
flipEl.addEventListener("change", e => {
  const entry = fadeTo ?? current;
  if (!entry) return;
  if (e.target.checked) entry.mesh.quaternion.set(...FLIP_Q);
  else entry.mesh.quaternion.set(0, 0, 0, 1);
});

switchWorld(WORLDS["aerotheworld"]);
if (PRELOAD_ALL) for (const w of Object.values(WORLDS)) getWorldEntry(w);

// ---------- audio analysis bridge (implementation lives in audio-analysis.js) ----------
const audioAnalysis = new AudioAnalysis();
const micBtn = document.getElementById("mic");
const meterLow = document.getElementById("mLow");
const meterMid = document.getElementById("mMid");
const meterHigh = document.getElementById("mHigh");
const audioInput = document.getElementById("audioInput");
const beatEl = document.getElementById("beat");
const chromaBars = Array.from({ length: 12 }, () => document.createElement("i"));
document.getElementById("chroma").append(...chromaBars);

async function refreshAudioInputs() {
  const devices = await audioAnalysis.listInputs();
  const selected = audioInput.value;
  audioInput.replaceChildren(new Option("Default audio input", "default"));
  devices.forEach((device, index) => audioInput.add(new Option(device.label || `Audio input ${index + 1}`, device.deviceId)));
  if ([...audioInput.options].some(option => option.value === selected)) audioInput.value = selected;
}

async function enableAudio() {
  try {
    micBtn.textContent = "Starting…";
    await audioAnalysis.start(audioInput.value);
    await refreshAudioInputs();
    micBtn.textContent = "🎤 Audio on";
    micBtn.classList.add("accent");
  } catch (e) {
    console.error("audio input error", e);
    micBtn.textContent = "🎤 Audio blocked";
  }
}
micBtn.addEventListener("click", enableAudio);
const systemAudioBtn = document.getElementById("systemAudio");
systemAudioBtn.addEventListener("click", async () => {
  try {
    systemAudioBtn.textContent = "Choose a tab…";
    await audioAnalysis.startSystemAudio();
    systemAudioBtn.textContent = "🖥️ System audio on";
    systemAudioBtn.classList.add("accent");
    micBtn.classList.remove("accent");
  } catch (e) {
    console.error("system audio error", e);
    systemAudioBtn.textContent = "🖥️ No shared audio";
  }
});
audioInput.addEventListener("change", () => { if (micBtn.classList.contains("accent")) enableAudio(); });
navigator.mediaDevices?.addEventListener("devicechange", refreshAudioInputs);
refreshAudioInputs();

audioAnalysis.addEventListener("features", ({ detail: f }) => {
  uBass.value = f.bass; uMid.value = f.mid; uTreble.value = f.treble;
  uVolume.value = f.volume;
  // Pitch-class groups gate the three genre palette accents.
  const chromaMax = indices => Math.max(0, ...indices.map(index => f.chroma[index] || 0));
  uLowColorGate.value = chromaMax([0, 2, 4]);          // C, D, E
  uMidColorGate.value = chromaMax([5, 7, 9]);          // F, G, A
  uSparkleColorGate.value = chromaMax([1, 3, 6, 8, 10, 11]); // accidentals + B
  // Generic audio routing for every ported MorphLab shader mode. The mode
  // defines spatial topology; these normalized signals animate its controls.
  if (morphState.audioReactive) {
    const amount = morphState.audioAmount;
    if (f.beat) morphBeatProgress = (morphBeatProgress + 0.125 * amount) % 1;
    uMorphProgress.value = morphBeatProgress;
    uMorphDisplacement.value = morphState.displacement * Math.min(2, (f.volume * 0.65 + f.bass * 0.9) * amount);
    uMorphFrequency.value = morphState.frequency * (1 + (Math.min(1.5, f.mid * 0.45 + f.treble * 0.3) - 0.25) * amount);
    uMorphColorIntensity.value = morphState.colorIntensity * Math.min(1.5, 0.2 + (f.mid * 0.8 + f.treble * 0.25) * amount);
    uTwistStrength.value = morphState.twistStrength * amount * (Math.sin(performance.now() * 0.0015) * f.mid + f.bass * 0.25);
    uTwistEmitterCount.value = Math.max(1, Math.min(6, Math.round(morphState.emitterCount + f.treble * 2 * amount)));
  }
  meterLow.style.width = Math.min(100, f.bass * 66) + "%";
  meterMid.style.width = Math.min(100, f.mid * 66) + "%";
  meterHigh.style.width = Math.min(100, f.treble * 66) + "%";
  document.getElementById("volume").textContent = f.volume.toFixed(2);
  document.getElementById("centroid").textContent = `${Math.round(f.centroidHz)} Hz`;
  document.getElementById("audioClass").textContent = f.classification;
  document.getElementById("chromaKey").textContent = f.dominantChroma;
  chromaBars.forEach((bar, index) => bar.style.transform = `scaleY(${Math.max(0.08, f.chroma[index] || 0)})`);
  beatEl.textContent = f.beat ? "BEAT" : "–";
  beatEl.classList.toggle("beat", f.beat);
});

audioAnalysis.addEventListener("classifierstate", ({ detail }) => {
  const genreEl = document.getElementById("genre");
  genreEl.textContent = detail.ready ? "listening…" : "model unavailable";
  genreEl.classList.toggle("pending", !detail.ready);
});

const genrePalettes = {
  electronic: [0x2563eb, 0x8b5cf6, 0xffffff], electronica: [0x0ea5e9, 0x7c3aed, 0xe0f2fe], electro: [0x06b6d4, 0xd946ef, 0xffffff],
  dance: [0x06b6d4, 0xec4899, 0xfef08a], House: [0x2563eb, 0xd946ef, 0xffffff], ambient: [0x0891b2, 0x4f46e5, 0xa5f3fc],
  rock: [0xdc2626, 0xf97316, 0xfef3c7], "alternative rock": [0xbe123c, 0xea580c, 0xfde68a], "classic rock": [0xb91c1c, 0xd97706, 0xfef3c7],
  "indie rock": [0xe11d48, 0x7c3aed, 0xfbcfe8], "hard rock": [0x991b1b, 0xdc2626, 0xfbbf24], "Progressive rock": [0x7c2d12, 0x7e22ce, 0xfef08a],
  metal: [0x52525b, 0xdc2626, 0xffffff], "heavy metal": [0x27272a, 0xb91c1c, 0xfacc15], punk: [0xdb2777, 0x84cc16, 0xffffff],
  pop: [0xec4899, 0x8b5cf6, 0xffffff], "indie pop": [0xf472b6, 0x818cf8, 0xfef3c7], indie: [0xc026d3, 0x4f46e5, 0xf5d0fe],
  jazz: [0x7c3aed, 0xd97706, 0xfef3c7], blues: [0x1d4ed8, 0x6366f1, 0xbfdbfe], soul: [0x9333ea, 0xf59e0b, 0xfef3c7],
  funk: [0xf59e0b, 0xdb2777, 0xd9f99d], "Hip-Hop": [0xf59e0b, 0x7c3aed, 0xffffff], rnb: [0x7e22ce, 0xec4899, 0xfce7f3],
  folk: [0x65a30d, 0xd97706, 0xfef3c7], country: [0x92400e, 0xf59e0b, 0xfef3c7], experimental: [0x14b8a6, 0xf43f5e, 0xe0e7ff],
};
const moodColors = {
  happy: 0xfacc15, party: 0xec4899, catchy: 0xf472b6, beautiful: 0xc4b5fd,
  chill: 0x67e8f9, chillout: 0x22d3ee, Mellow: 0x5eead4, "easy listening": 0xfde68a,
  sad: 0x60a5fa, sexy: 0xfb7185,
};
const setDynoColor = (uniform, hex) => {
  const color = new THREE.Color(hex).convertSRGBToLinear();
  uniform.value = new THREE.Vector3(color.r, color.g, color.b);
};
audioAnalysis.addEventListener("classification", ({ detail }) => {
  document.getElementById("genre").textContent = `${detail.genre.label} ${Math.round(detail.genre.confidence * 100)}%`;
  document.getElementById("mood").textContent = detail.mood.label;
  document.getElementById("instrument").textContent = detail.instrument.label;
  if (!document.getElementById("autoVisuals").checked) return;
  const palette = genrePalettes[detail.genre.label] || [0x3b82f6, 0x8b5cf6, 0xffffff];
  setDynoColor(uBassColor, palette[0]); setDynoColor(uMidColor, palette[1]); setDynoColor(uSparkleColor, palette[2]);
  setDynoColor(uMoodColor, moodColors[detail.mood.label] || 0x818cf8);
  uMoodColorAmt.value = Math.min(0.6, Math.max(0.15, detail.mood.confidence * 0.75));
  const energetic = ["party", "happy", "catchy", "dance"].includes(detail.mood.label);
  const calm = ["chill", "chillout", "Mellow", "easy listening", "sad"].includes(detail.mood.label);
  uSpeed.value = energetic ? 1.7 : calm ? 0.7 : 1.15;
  uSparkleAmt.value = detail.instrument.label.includes("vocal") ? 0.7 : detail.instrument.label === "guitar" ? 0.5 : 0.35;
});

const midiBtn = document.getElementById("midi");
midiBtn.addEventListener("click", async () => {
  try { await audioAnalysis.enableMidi(); midiBtn.classList.add("accent"); }
  catch (e) { console.error("MIDI error", e); midiBtn.textContent = "🎚️ MIDI unavailable"; }
});
audioAnalysis.addEventListener("midistatechange", ({ detail }) => {
  midiBtn.textContent = detail.inputs.length ? `🎚️ MIDI (${detail.inputs.length})` : "🎚️ MIDI (none)";
});
const midiLearnBtn = document.getElementById("midiLearn");
midiLearnBtn.addEventListener("click", () => {
  audioAnalysis.learnMidi(document.getElementById("midiTarget").value);
  midiLearnBtn.textContent = "Move a control…";
  midiLearnBtn.classList.add("accent");
});
audioAnalysis.addEventListener("midimapping", ({ detail }) => {
  midiLearnBtn.textContent = `Mapped CC ${detail.controller}`;
  midiLearnBtn.classList.remove("accent");
});
// Consumers can map controller messages by listening for this event.
audioAnalysis.addEventListener("midi", ({ detail }) => {
  window.dispatchEvent(new CustomEvent("djcontrol", { detail }));
});

// ---------- shader control panel ----------
const slidersEl = document.getElementById("shaderSliders");
const morphUi = document.createElement("section");
morphUi.innerHTML = `<div class="sp-sub" style="margin-top:0;padding-top:0;border-top:0">MorphLab effect</div>
  <div class="srow select-row"><select aria-label="MorphLab effect"></select></div>
  <div class="effect-help"></div>
  <div class="morph-actions"><button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Next</button></div>
  <label class="toggle-row"><span>Audio reactive</span><input type="checkbox" data-key="audioReactive" checked></label>
  <div class="morph-common"></div>
  <div class="context-controls morph-twist" hidden><div class="sp-sub">Twist emitters</div></div>
  <div class="sp-sub">Splat shader</div>`;
slidersEl.append(morphUi);

const morphSelect = morphUi.querySelector("select");
const groups = new Map();
for (const item of MORPH_EFFECT_DEFINITIONS) {
  if (!groups.has(item.group)) {
    const group = document.createElement("optgroup");
    group.label = item.group; groups.set(item.group, group); morphSelect.append(group);
  }
  const option = document.createElement("option");
  option.value = item.name; option.textContent = item.label + (item.available ? "" : " (coming later)");
  option.disabled = !item.available; groups.get(item.group).append(option);
}

const MORPH_PARAMS = [
  { key: "displacement", label: "Displacement", min: 0, max: 1, step: .01 },
  { key: "frequency", label: "Pattern frequency", min: .2, max: 6, step: .05 },
  { key: "radius", label: "Effect radius", min: 1, max: 100, step: 1 },
  { key: "colorIntensity", label: "Color intensity", min: 0, max: 1.5, step: .01 },
  { key: "audioAmount", label: "Audio response", min: 0, max: 2, step: .05 },
  { key: "progress", label: "Manual phase", min: 0, max: 1, step: .01, manual: true },
];
const TWIST_PARAMS = [
  { key: "twistStrength", label: "Twist strength", min: 0, max: 2, step: .01 },
  { key: "emitterCount", label: "Emitter count", min: 1, max: 6, step: 1 },
  { key: "emitterRadius", label: "Emitter radius", min: 0, max: 30, step: .5 },
  { key: "influenceRadius", label: "Influence radius", min: 1, max: 100, step: 1 },
  { key: "falloff", label: "Falloff", min: .25, max: 6, step: .05 },
];
const morphInputs = new Map();
function addMorphSlider(parent, p) {
  const row = document.createElement("div"); row.className = "srow"; row.dataset.key = p.key;
  row.innerHTML = `<div class="lbl"><span>${p.label}</span><b></b></div>`;
  const input = document.createElement("input"); input.type = "range";
  Object.assign(input, { min: p.min, max: p.max, step: p.step });
  input.addEventListener("input", () => { morphState[p.key] = Number(input.value); syncMorphConfig(); syncMorphUi(); });
  row.append(input); parent.append(row); morphInputs.set(p.key, { input, value: row.querySelector("b"), row });
}
MORPH_PARAMS.forEach(p => addMorphSlider(morphUi.querySelector(".morph-common"), p));
TWIST_PARAMS.forEach(p => addMorphSlider(morphUi.querySelector(".morph-twist"), p));
const axisRow = document.createElement("div"); axisRow.className = "srow select-row";
axisRow.innerHTML = `<div class="lbl"><span>Twist axis</span></div><select aria-label="Twist axis"><option value="0">X axis</option><option value="1">Y axis</option><option value="2">Z axis</option><option value="3">All axes</option></select>`;
morphUi.querySelector(".morph-twist").append(axisRow);
axisRow.querySelector("select").addEventListener("change", e => { morphState.twistAxis = Number(e.target.value); syncMorphConfig(); });

syncMorphUi = () => {
  const definition = MORPH_EFFECT_DEFINITIONS.find(item => item.name === morphState.effect);
  morphSelect.value = morphState.effect;
  morphUi.querySelector(".effect-help").textContent = definition?.description || "";
  morphUi.querySelector('[data-key="audioReactive"]').checked = morphState.audioReactive;
  morphUi.querySelector(".morph-twist").hidden = morphState.effect !== "twist";
  for (const [key, refs] of morphInputs) {
    refs.input.value = morphState[key]; refs.value.textContent = Number(morphState[key]).toFixed(key === "emitterCount" || key === "radius" || key === "influenceRadius" ? 0 : 2);
    refs.row.hidden = key === "progress" && morphState.audioReactive;
  }
  axisRow.querySelector("select").value = String(morphState.twistAxis);
  syncMorphConfig();
};
morphSelect.addEventListener("change", () => setMorphEffect(morphSelect.value));
morphUi.querySelector('[data-key="audioReactive"]').addEventListener("change", e => { morphState.audioReactive = e.target.checked; syncMorphUi(); });
morphUi.querySelectorAll("[data-step]").forEach(button => button.addEventListener("click", () => {
  const available = MORPH_EFFECT_DEFINITIONS.filter(item => item.available);
  const index = available.findIndex(item => item.name === morphState.effect);
  setMorphEffect(available[(index + Number(button.dataset.step) + available.length) % available.length].name);
}));
syncMorphUi();

const SHADER_PARAMS = [
  { u: uIntensity, label: "Master reactivity", min: 0, max: 3,   step: 0.05, def: 0.35 },
  { u: uBassAmt,   label: "Low pulse",         min: 0, max: 4,   step: 0.05, def: 0.70 },
  { u: uMidAmt,    label: "Mid wave amount",   min: 0, max: 4,   step: 0.05, def: 1.5 },
  { u: uWaveFreq,  label: "Wave frequency",    min: 0.02, max: 1.2, step: 0.01, def: 0.89 },
  { u: uTrebleAmt, label: "High shimmer",      min: 0, max: 1.5, step: 0.02, def: 0.56 },
  { u: uColorAmt,  label: "Color amount",      min: 0, max: 3,   step: 0.05, def: 0.85 },
  { u: uSparkleAmt,label: "High sparkle",      min: 0, max: 3,   step: 0.05, def: 0.35 },
  { u: uSpeed,     label: "Animation speed",   min: 0, max: 3,   step: 0.05, def: 1.15 },
  { u: uChromaThreshold, label: "Chroma color gate", min: 0, max: 0.9, step: 0.01, def: 0.45 },
];

for (const p of SHADER_PARAMS) {
  const row = document.createElement("div");
  row.className = "srow";
  const val = document.createElement("b");
  val.textContent = p.def.toFixed(2);
  const lbl = document.createElement("div");
  lbl.className = "lbl";
  const name = document.createElement("span");
  name.textContent = p.label;
  lbl.append(name, val);
  const input = document.createElement("input");
  input.type = "range";
  input.min = p.min; input.max = p.max; input.step = p.step; input.value = p.def;
  input.addEventListener("input", () => {
    const v = parseFloat(input.value);
    p.u.value = v;
    val.textContent = v.toFixed(2);
  });
  p._input = input; p._val = val;
  row.append(lbl, input);
  slidersEl.append(row);
}

// color options
const v2hex = v => "#" + [v.x, v.y, v.z]
  .map(c => Math.round(Math.max(0, Math.min(1, c)) * 255).toString(16).padStart(2, "0")).join("");
const hex2v = h => new THREE.Vector3(
  parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

const COLOR_PARAMS = [
  { u: uMidColor,     label: "Mid / fractal color", def: new THREE.Vector3(0.55, 0.25, 0.9) },
  { u: uBassColor,    label: "Low glow color",      def: new THREE.Vector3(0.15, 0.4, 1.0) },
  { u: uSparkleColor, label: "Sparkle color",       def: new THREE.Vector3(1.0, 1.0, 1.0) },
];

for (const p of COLOR_PARAMS) {
  const row = document.createElement("div");
  row.className = "srow crow";
  const name = document.createElement("span");
  name.textContent = p.label;
  const input = document.createElement("input");
  input.type = "color";
  input.value = v2hex(p.def);
  input.addEventListener("input", () => { p.u.value = hex2v(input.value); });
  p._input = input;
  row.append(name, input);
  slidersEl.append(row);
}

// audio processing settings
const audDiv = document.createElement("div");
audDiv.className = "sp-sub";
audDiv.textContent = "Audio processing";
slidersEl.append(audDiv);

const AUDIO_PARAMS = [
  { key: "bassGain",   label: "Low gain",      min: 0,    max: 6,    step: 0.1,  def: 1.0 },
  { key: "midGain",    label: "Mid gain",      min: 0,    max: 6,    step: 0.1,  def: 1.0 },
  { key: "trebleGain", label: "High gain",     min: 0,    max: 8,    step: 0.1,  def: 1.1 },
  { key: "gate",       label: "Noise gate",    min: 0,    max: 0.4,  step: 0.01, def: 0.06 },
  { key: "contrast",   label: "Contrast",      min: 0.5,  max: 4,    step: 0.1,  def: 2.6 },
  { key: "attack",     label: "Attack",        min: 0.05, max: 1,    step: 0.01, def: 0.9 },
  { key: "release",    label: "Release",       min: 0.02, max: 1,    step: 0.01, def: 0.18 },
  { key: "smoothing",  label: "FFT smoothing", min: 0,    max: 0.95, step: 0.05, def: 0.25 },
];

for (const p of AUDIO_PARAMS) {
  const row = document.createElement("div");
  row.className = "srow";
  const val = document.createElement("b");
  val.textContent = p.def.toFixed(2);
  const lbl = document.createElement("div");
  lbl.className = "lbl";
  const name = document.createElement("span");
  name.textContent = p.label;
  lbl.append(name, val);
  const input = document.createElement("input");
  input.type = "range";
  input.min = p.min; input.max = p.max; input.step = p.step; input.value = p.def;
  input.addEventListener("input", () => {
    const v = parseFloat(input.value);
    audioAnalysis.setConfig(p.key, v);
    val.textContent = v.toFixed(2);
  });
  p._input = input; p._val = val;
  row.append(lbl, input);
  slidersEl.append(row);
}

document.getElementById("shaderReset").addEventListener("click", () => {
  Object.assign(morphState, MORPH_DEFAULTS);
  morphBeatProgress = 0;
  uMorphMode.value = morphLabModeId(morphState.effect);
  syncMorphUi();
  for (const p of SHADER_PARAMS) {
    p.u.value = p.def;
    p._input.value = p.def;
    p._val.textContent = p.def.toFixed(2);
  }
  for (const p of COLOR_PARAMS) {
    p.u.value = p.def.clone();
    p._input.value = v2hex(p.def);
  }
  for (const p of AUDIO_PARAMS) {
    audioAnalysis.setConfig(p.key, p.def);
    p._input.value = p.def;
    p._val.textContent = p.def.toFixed(2);
  }
});

const shaderPanel = document.getElementById("shaderPanel");
document.getElementById("toggleShader").addEventListener("click", () => {
  shaderPanel.classList.toggle("hidden");
});

// ---------- controls (pointer-lock fly) ----------
const controls = new PointerLockControls(camera, renderer.domElement);
const enter = document.getElementById("enter");
const enterBtn = document.getElementById("enterBtn");
const lookHint = document.getElementById("lookHint");
enterBtn.addEventListener("click", () => controls.lock());
// Click the 3D view to (re-)enter look mode. UI elements sit above the canvas,
// so clicking a button/slider won't trigger this.
renderer.domElement.addEventListener("click", () => { if (!capturing) controls.lock(); });
controls.addEventListener("lock", () => { enter.style.display = "none"; lookHint.style.display = "none"; });
controls.addEventListener("unlock", () => { if (!capturing) lookHint.style.display = "block"; });

const keys = new Set();
const MOVE = { forward: 0, right: 0, up: 0 };
addEventListener("keydown", e => {
  keys.add(e.code);
  if (e.code === "KeyP") { e.preventDefault(); capturePanorama(); }
});
addEventListener("keyup", e => keys.delete(e.code));

let moveSpeed = 6;   // base units/sec, set by the Fly speed slider
function updateMove(dt) {
  const boost = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 4 : 1;
  const speed = moveSpeed * boost * dt;
  let f = 0, r = 0, u = 0;
  if (keys.has("KeyW")) f += 1;
  if (keys.has("KeyS")) f -= 1;
  if (keys.has("KeyD")) r += 1;
  if (keys.has("KeyA")) r -= 1;
  if (keys.has("Space") || keys.has("KeyE")) u += 1;             // up
  if (keys.has("ControlLeft") || keys.has("KeyC") || keys.has("KeyQ")) u -= 1;  // down
  if (f) controls.moveForward(f * speed);
  if (r) controls.moveRight(r * speed);
  if (u) camera.position.y += u * speed;
}

document.getElementById("flySpeed").addEventListener("input", e => {
  moveSpeed = parseFloat(e.target.value);
  document.getElementById("flySpeedVal").textContent = moveSpeed.toFixed(0);
});

document.getElementById("reset").addEventListener("click", () => {
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);
});

// ---------- main loop ----------
const posEl = document.getElementById("pos");
let capturing = false;
let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (capturing) return;               // capture routine drives its own renders
  if (controls.isLocked) updateMove(dt);
  tickFade(dt);   // advance world crossfade; audio uniforms are pushed by the AudioAnalysis "features" event
  animateT.value = now / 1000;
  // push uniform changes into the splat shaders of every world in the scene
  for (const entry of meshCache.values())
    if (entry.mesh.parent) entry.mesh.updateVersion();
  const p = camera.position;
  posEl.textContent = `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
  renderer.render(scene, camera);
});

addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- panorama capture ----------
const statusEl = document.getElementById("status");
const statusText = document.getElementById("statusText");
const statusBar = document.getElementById("statusBar");
function setStatus(show, text, pct) {
  statusEl.classList.toggle("show", show);
  if (text != null) statusText.textContent = text;
  if (pct != null) statusBar.style.width = pct + "%";
}
const nextFrame = () => new Promise(r => requestAnimationFrame(r));

document.getElementById("capture").addEventListener("click", () => capturePanorama());

// 6 cube faces: forward direction + a chosen up vector
const FACES = [
  { dir: [ 1, 0, 0], up: [0, 1, 0] }, // +X
  { dir: [-1, 0, 0], up: [0, 1, 0] }, // -X
  { dir: [ 0, 1, 0], up: [0, 0,-1] }, // +Y
  { dir: [ 0,-1, 0], up: [0, 0, 1] }, // -Y
  { dir: [ 0, 0, 1], up: [0, 1, 0] }, // +Z
  { dir: [ 0, 0,-1], up: [0, 1, 0] }, // -Z
];

async function capturePanorama() {
  if (capturing) return;
  capturing = true;
  const wasLocked = controls.isLocked;
  if (wasLocked) controls.unlock();
  enter.style.display = "none";

  const outW = parseInt(document.getElementById("panoRes").value, 10);
  const outH = outW / 2;
  const FACE = outW >= 8192 ? 2048 : 1024;   // per-face cube resolution
  setStatus(true, "Rendering cube faces… 0/6", 0);

  const camPos = camera.position.clone();
  const savedQuat = camera.quaternion.clone();
  const savedFov = camera.fov, savedAspect = camera.aspect;

  // dedicated square camera for the 6 faces
  const faceCam = new THREE.PerspectiveCamera(90, 1, camera.near, camera.far);
  faceCam.position.copy(camPos);

  const rt = new THREE.WebGLRenderTarget(FACE, FACE, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat, type: THREE.UnsignedByteType,
  });

  const faces = [];   // { buf, R, U, F }
  const tmp = new THREE.Vector3();

  for (let i = 0; i < FACES.length; i++) {
    const f = FACES[i];
    faceCam.up.set(f.up[0], f.up[1], f.up[2]);
    faceCam.position.copy(camPos);
    faceCam.lookAt(camPos.x + f.dir[0], camPos.y + f.dir[1], camPos.z + f.dir[2]);
    faceCam.updateMatrixWorld(true);

    // Spark sorts splats asynchronously per-view — render a few frames so the
    // sort settles for this orientation before we read pixels.
    renderer.setRenderTarget(rt);
    for (let k = 0; k < 4; k++) { renderer.render(scene, faceCam); await nextFrame(); }

    const buf = new Uint8Array(FACE * FACE * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, FACE, FACE, buf);

    // exact basis actually used by THREE for this face (render/sample consistency)
    const R = new THREE.Vector3().setFromMatrixColumn(faceCam.matrixWorld, 0);
    const U = new THREE.Vector3().setFromMatrixColumn(faceCam.matrixWorld, 1);
    const F = tmp.setFromMatrixColumn(faceCam.matrixWorld, 2).clone().negate();
    faces.push({ buf, R, U, F });

    setStatus(true, `Rendering cube faces… ${i + 1}/6`, ((i + 1) / 6) * 45);
  }

  renderer.setRenderTarget(null);

  // ---- reproject cube -> equirectangular ----
  setStatus(true, "Stitching equirectangular…", 50);
  await nextFrame();
  const out = new Uint8ClampedArray(outW * outH * 4);
  const d = new THREE.Vector3();

  for (let y = 0; y < outH; y++) {
    const lat = Math.PI / 2 - (y + 0.5) / outH * Math.PI;      // +90°..-90°
    const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
    for (let x = 0; x < outW; x++) {
      const lon = (x + 0.5) / outW * 2 * Math.PI - Math.PI;    // -180°..+180°
      d.set(Math.sin(lon) * cosLat, sinLat, Math.cos(lon) * cosLat);

      // pick dominant face
      let best = -Infinity, bi = 0;
      for (let i = 0; i < 6; i++) { const t = d.dot(faces[i].F); if (t > best) { best = t; bi = i; } }
      const fc = faces[bi];
      const t = d.dot(fc.F);
      const u = d.dot(fc.R) / t;   // [-1,1] right
      const v = d.dot(fc.U) / t;   // [-1,1] up
      const [r, g, b] = sampleFace(fc.buf, FACE, u, v);

      const o = (y * outW + x) * 4;
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
    }
    if ((y & 63) === 0) { setStatus(true, "Stitching equirectangular…", 50 + (y / outH) * 45); await nextFrame(); }
  }

  // ---- encode + download ----
  setStatus(true, "Encoding PNG…", 97);
  await nextFrame();
  const cv = document.createElement("canvas");
  cv.width = outW; cv.height = outH;
  cv.getContext("2d").putImageData(new ImageData(out, outW, outH), 0, 0);
  cv.toBlob(blob => {
    const a = document.createElement("a");
    const p = camPos;
    a.download = `panorama_${p.x.toFixed(1)}_${p.y.toFixed(1)}_${p.z.toFixed(1)}_${outW}.png`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png");

  // cleanup / restore
  rt.dispose();
  camera.position.copy(camPos);
  camera.quaternion.copy(savedQuat);
  camera.fov = savedFov; camera.aspect = savedAspect; camera.updateProjectionMatrix();
  setStatus(true, "Saved ✔", 100);
  setTimeout(() => setStatus(false), 1200);
  capturing = false;
  last = performance.now();
}

// bilinear sample of a face buffer. u,v in [-1,1] (v = up).
// readRenderTargetPixels is bottom-up, so we flip rows.
function sampleFace(buf, size, u, v) {
  let fx = (u * 0.5 + 0.5) * size - 0.5;
  let fy = (1 - (v * 0.5 + 0.5)) * size - 0.5;   // top-based row
  fx = Math.max(0, Math.min(size - 1, fx));
  fy = Math.max(0, Math.min(size - 1, fy));
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, size - 1), y1 = Math.min(y0 + 1, size - 1);
  const tx = fx - x0, ty = fy - y0;
  const px = (x, y) => { const by = size - 1 - y; const i = (by * size + x) * 4; return i; };
  const a = px(x0, y0), b = px(x1, y0), c = px(x0, y1), e = px(x1, y1);
  const lerp = (m, n, t) => m + (n - m) * t;
  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const top = lerp(buf[a + k], buf[b + k], tx);
    const bot = lerp(buf[c + k], buf[e + k], tx);
    out[k] = lerp(top, bot, ty);
  }
  return out;
}
