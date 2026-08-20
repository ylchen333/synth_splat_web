/**
 * MorphLab-derived Gaussian-splat effects.
 * Source revision: 6fa766a661e7b2be54ae4dafc9b535d43fc0ff2c
 * Source: https://github.com/VibrantNebula/3DGS_Morphlab
 * License: MIT; see THIRD_PARTY_NOTICES.md.
 *
 * Upstream-derived shader and layout code belongs here. SynthSplat audio
 * routing and rendering composition belong in splat_render.js.
 */

import * as THREE from "three";

export const MORPHLAB_SOURCE_REVISION = "6fa766a661e7b2be54ae4dafc9b535d43fc0ff2c";

export const MORPH_EFFECTS = Object.freeze({
  "off": 0,
  "twist": 1,
  "fractalBreathing": 4,
  "squareKaleidoscopicIfs": 5,
  "hexKaleidoscopicIfs": 6,
  "fractalTruchetMaze": 7,
  "periodicDomainWarpedTessellation": 8,
  "polarLogRadialTunnel": 9,
  "flowerOfLifeLattice": 10,
  "sierpinskiMirrorMandala": 11,
  "apollonianCirclePackingTessellation": 12,
  "kochSnowflakeHexTiling": 13,
  "recursiveSquareTempleTessellation": 14,
  "apollonianFlowerOfLife": 15,
  "breathingOvalNet": 16,
  "radialBloomTunnel": 17,
  "flowingRibbonLattice": 18,
  "ornamentalCarpetWarp": 19,
  "geometricGlyphCathedral": 20,
  "radialRibbonCarpetHybrid": 21,
  "girihDecagon": 22,
  "girihPentagon": 23,
  "girihRhombus": 24,
  "girihBowTie": 25,
  "girihElongatedHexagon": 26,
  "girihTileSet": 27,
  "wallpaperP4m": 28,
  "wallpaperP6m": 29,
  "wallpaperPmm": 30,
  "wallpaperCmm": 31,
  "wallpaperP4g": 32,
  "wallpaperP3m1": 33,
  "wallpaperMosqueHybrid": 34,
  "arabicStarEight": 35,
  "arabicStarTen": 36,
  "arabicStarTwelve": 37,
  "arabicStarSixteen": 38,
  "arabicRosetteCeiling": 39,
  "volumetricKaleidoscope": 40
});
export const MORPH_EFFECT_NAMES = Object.freeze(Object.keys(MORPH_EFFECTS));

const effect = (name, label, group, description, available = true) =>
  Object.freeze({ name, label, group, description, available });

export const MORPH_EFFECT_DEFINITIONS = Object.freeze([
  effect("off", "Off", "General", "Render the world without a MorphLab deformation."),
  effect("twist", "Multi-emitter twist", "Deformation", "Twist splats around one or more audio-driven emitter axes."),
  effect("fractalBreathing", "Fractal breathing", "Deformation", "A pulsing recursive displacement field."),
  effect("squareKaleidoscopicIfs", "Square kaleidoscope IFS", "Kaleidoscope & IFS", "Mirrored square recursive geometry."),
  effect("hexKaleidoscopicIfs", "Hex kaleidoscope IFS", "Kaleidoscope & IFS", "Six-fold mirrored recursive geometry."),
  effect("fractalTruchetMaze", "Fractal Truchet maze", "Fractal fields", "Interlocking maze arcs with recursive motion."),
  effect("periodicDomainWarpedTessellation", "Domain-warp tessellation", "Fractal fields", "Periodic cells distorted by a flowing domain warp."),
  effect("polarLogRadialTunnel", "Polar log tunnel", "Tunnels & blooms", "Log-polar rings that form a radial tunnel."),
  effect("flowerOfLifeLattice", "Flower-of-life lattice", "Fractal fields", "Overlapping circular sacred-geometry lattice."),
  effect("sierpinskiMirrorMandala", "Sierpinski mirror mandala", "Fractal fields", "Mirrored triangular recursion arranged as a mandala."),
  effect("apollonianCirclePackingTessellation", "Apollonian circle packing", "Fractal fields", "Nested circle-packing tessellation."),
  effect("kochSnowflakeHexTiling", "Koch snowflake tiling", "Fractal fields", "Recursive snowflake edges on a hexagonal field."),
  effect("recursiveSquareTempleTessellation", "Recursive square temple", "Fractal fields", "Nested square architectural tessellation."),
  effect("apollonianFlowerOfLife", "Apollonian flower-of-life", "Fractal fields", "Circle packing blended with flower-of-life symmetry."),
  effect("breathingOvalNet", "Breathing oval net", "Tunnels & blooms", "A soft animated network of nested ovals."),
  effect("radialBloomTunnel", "Radial bloom tunnel", "Tunnels & blooms", "Petal-like radial repetitions forming a tunnel."),
  effect("flowingRibbonLattice", "Flowing ribbon lattice", "Tunnels & blooms", "Interwoven ribbons moving through a repeating lattice."),
  effect("ornamentalCarpetWarp", "Ornamental carpet warp", "Ornamental", "A woven ornamental field with animated warping."),
  effect("geometricGlyphCathedral", "Geometric glyph cathedral", "Ornamental", "Layered architectural glyphs and arches."),
  effect("radialRibbonCarpetHybrid", "Radial ribbon carpet", "Ornamental", "Radial ribbons fused with a carpet-like repeat."),
  ...[
    ["girihDecagon", "Girih decagon"], ["girihPentagon", "Girih pentagon"],
    ["girihRhombus", "Girih rhombus"], ["girihBowTie", "Girih bow tie"],
    ["girihElongatedHexagon", "Girih elongated hexagon"], ["girihTileSet", "Girih tile set"],
  ].map(([name, label]) => effect(name, label, "Girih", "Islamic geometric strapwork tessellation.")),
  ...[
    ["wallpaperP4m", "Wallpaper p4m"], ["wallpaperP6m", "Wallpaper p6m"],
    ["wallpaperPmm", "Wallpaper pmm"], ["wallpaperCmm", "Wallpaper cmm"],
    ["wallpaperP4g", "Wallpaper p4g"], ["wallpaperP3m1", "Wallpaper p3m1"],
    ["wallpaperMosqueHybrid", "Wallpaper mosque hybrid"],
  ].map(([name, label]) => effect(name, label, "Wallpaper groups", "A crystallographic reflection and rotation pattern.")),
  ...[
    ["arabicStarEight", "Arabic 8-point star"], ["arabicStarTen", "Arabic 10-point star"],
    ["arabicStarTwelve", "Arabic 12-point star"], ["arabicStarSixteen", "Arabic 16-point star"],
    ["arabicRosetteCeiling", "Arabic rosette ceiling"],
  ].map(([name, label]) => effect(name, label, "Arabic geometry", "Radial star and rosette geometry.")),
  effect("volumetricKaleidoscope", "Volumetric kaleidoscope", "Layouts", "Requires multi-instance world rendering; ported but not enabled yet.", false),
]);

export function morphLabModeId(name) {
  if (!(name in MORPH_EFFECTS)) throw new Error(`Unknown MorphLab effect: ${name}`);
  return MORPH_EFFECTS[name];
}

export function morphLabShaderFunctions() {
  return /* glsl */ `
vec2 morphLabTwistPlane(vec2 plane, float longitudinal, float strength) {
              float radius = length(plane);
              if (radius <= 0.00001) {
                return plane;
              }

              float theta = atan(plane.y, plane.x);
              theta = theta + longitudinal * strength * 6.28318530718;
              return vec2(cos(theta), sin(theta)) * radius;
            }

            float morphLabTwistFalloff(vec3 center, vec3 pivot, float influenceRadius, float falloffPower) {
              float safeRadius = max(influenceRadius, 0.0001);
              float distanceToPivot = distance(center, pivot);
              float normalizedDistance = distanceToPivot / safeRadius;
              float softFalloff = 1.0 / (1.0 + pow(normalizedDistance, max(falloffPower, 0.0001)));
              return clamp(softFalloff, 0.0, 1.0);
            }

            vec3 morphLabApplySingleAxisTwist(vec3 center, vec3 pivot, int axis, float strength, float influenceRadius, float falloffPower) {
              float fieldWeight = morphLabTwistFalloff(center, pivot, influenceRadius, falloffPower);
              if (abs(strength) <= 0.00001) {
                return center;
              }

              vec3 p = center - pivot;
              float weightedStrength = strength * fieldWeight;
              if (axis == 0) {
                p.yz = morphLabTwistPlane(p.yz, p.x, weightedStrength);
              } else if (axis == 1) {
                p.xz = morphLabTwistPlane(p.xz, p.y, weightedStrength);
              } else {
                p.xy = morphLabTwistPlane(p.xy, p.z, weightedStrength);
              }
              return p + pivot;
            }

            vec3 morphLabApplyAxisTwist(vec3 center, vec3 pivot, int axis, float strength, float influenceRadius, float falloffPower) {
              if (axis == 3) {
                vec3 p = morphLabApplySingleAxisTwist(center, pivot, 0, strength * 0.32, influenceRadius, falloffPower);
                p = morphLabApplySingleAxisTwist(p, pivot, 1, strength * 0.32, influenceRadius, falloffPower);
                return morphLabApplySingleAxisTwist(p, pivot, 2, strength * 0.32, influenceRadius, falloffPower);
              }
              return morphLabApplySingleAxisTwist(center, pivot, axis, strength, influenceRadius, falloffPower);
            }

            vec3 morphLabEmitterOffset(int axis, float index, float count, float radius) {
              if (count <= 1.0 || radius <= 0.00001) {
                return vec3(0.0);
              }

              float angle = 6.28318530718 * index / count;
              vec2 offset = vec2(cos(angle), sin(angle)) * radius;
              if (axis == 0) {
                return vec3(0.0, offset.x, offset.y);
              }
              if (axis == 1) {
                return vec3(offset.x, 0.0, offset.y);
              }
              return vec3(offset.x, offset.y, 0.0);
            }

            vec3 morphLabNearestEmitterPivot(vec3 center, vec3 pivot, int axis, float count, float radius) {
              vec3 nearestPivot = pivot;
              float nearestDistance = 340282346638528859811704183484516925440.0;

              for (int index = 0; index < 6; index++) {
                if (float(index) >= count) {
                  break;
                }
                vec3 candidate = pivot + morphLabEmitterOffset(axis, float(index), count, radius);
                float distanceToCandidate = distance(center, candidate);
                if (distanceToCandidate < nearestDistance) {
                  nearestDistance = distanceToCandidate;
                  nearestPivot = candidate;
                }
              }
              return nearestPivot;
            }

            vec3 morphLabPalette(float t) {
              vec3 a = vec3(0.5);
              vec3 b = vec3(0.5);
              vec3 c = vec3(1.0);
              vec3 d = vec3(0.263, 0.416, 0.557);
              return a + b * cos(6.28318530718 * (c * t + d));
            }

            float morphLabFractalBreathField(vec3 p, float time, float frequency) {
              vec3 q = p * frequency;
              float total = 0.0;
              float amplitude = 0.58;

              for (int index = 0; index < 4; index++) {
                q = fract(q * 1.55) - 0.5;
                float d = length(q) * exp(-length(p) * 0.18);
                d = abs(sin(d * 8.0 + time));
                total += pow(0.018 / max(d, 0.025), 1.08) * amplitude;
                amplitude *= 0.48;
              }

              return clamp(total, 0.0, 1.0);
            }

            vec3 morphLabFractalBreathOffset(vec3 p, float field, float phase, float displacement, float frequency) {
              vec3 radialDirection = normalize(p + vec3(0.0001, 0.0002, 0.0003));
              float breath = sin(phase);
              vec3 ripple = vec3(
                sin(p.y * frequency * 2.7 + phase),
                sin(p.z * frequency * 2.1 + phase * 1.17),
                sin(p.x * frequency * 2.4 - phase * 0.91)
              );
              return (radialDirection * breath + ripple * 0.38) * displacement * field;
            }

            vec2 morphLabFoldSquare(vec2 p) {
              for (int index = 0; index < 3; index++) {
                p = abs(fract(p * 1.42) - 0.5);
                p = p.yx * vec2(1.0, -1.0) + vec2(0.08);
              }
              return p;
            }

            vec2 morphLabFoldHex(vec2 p) {
              const vec2 k = vec2(-0.8660254, 0.5);
              for (int index = 0; index < 3; index++) {
                p = abs(fract(p * 1.36) - 0.5);
                p -= 2.0 * min(dot(k, p), 0.0) * k;
                p -= 2.0 * min(p.x, 0.0) * vec2(1.0, 0.0);
              }
              return p;
            }

            float morphLabTruchetField(vec3 p, float phase, float frequency) {
              vec2 cell = floor(p.xz * frequency);
              vec2 uv = fract(p.xz * frequency) - 0.5;
              float flip = step(0.5, fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453));
              uv.x *= mix(1.0, -1.0, flip);
              float arcA = abs(length(uv + vec2(0.5, 0.5)) - 0.5);
              float arcB = abs(length(uv - vec2(0.5, 0.5)) - 0.5);
              float maze = 1.0 - smoothstep(0.025, 0.12, min(arcA, arcB));
              return clamp(maze + 0.25 * sin(p.y * frequency * 2.0 + phase), 0.0, 1.0);
            }

            float morphLabDomainWarpField(vec3 p, float phase, float frequency) {
              vec3 q = p * frequency;
              for (int index = 0; index < 3; index++) {
                q += 0.45 * sin(q.yzx * 1.7 + phase + float(index));
              }
              return 0.5 + 0.5 * sin(q.x + sin(q.y) + cos(q.z) + phase);
            }

            float morphLabTunnelField(vec3 p, float phase, float frequency) {
              float radius = max(length(p.xz), 0.0001);
              float angle = atan(p.z, p.x);
              vec2 tunnel = vec2(log(radius) * frequency - phase * 0.22, angle * 3.0 + p.y * 0.35);
              vec2 cell = abs(fract(tunnel) - 0.5);
              float rings = 1.0 - smoothstep(0.08, 0.24, min(cell.x, cell.y));
              return clamp(rings, 0.0, 1.0);
            }

            float morphLabCircleStroke(vec2 p, vec2 center, float radius, float width) {
              return 1.0 - smoothstep(width, width * 2.2, abs(length(p - center) - radius));
            }

            float morphLabBoxStroke(vec2 p, vec2 halfSize, float width) {
              vec2 d = abs(p) - halfSize;
              float outsideDistance = length(max(d, 0.0));
              float insideDistance = min(max(d.x, d.y), 0.0);
              return 1.0 - smoothstep(width, width * 2.2, abs(outsideDistance + insideDistance));
            }

            float morphLabFlowerOfLifeField(vec3 p, float phase, float frequency) {
              vec2 q = fract(p.xz * frequency + 0.5) - 0.5;
              float field = morphLabCircleStroke(q, vec2(0.0), 0.31, 0.025);
              for (int index = 0; index < 6; index++) {
                float angle = 6.28318530718 * float(index) / 6.0 + phase * 0.04;
                vec2 center = vec2(cos(angle), sin(angle)) * 0.31;
                field = max(field, morphLabCircleStroke(q, center, 0.31, 0.02));
                field = max(field, 0.62 * morphLabCircleStroke(q, center * 0.5, 0.155, 0.016));
              }
              return clamp(field + 0.18 * sin(p.y * frequency * 1.7 + phase), 0.0, 1.0);
            }

            float morphLabSierpinskiField(vec3 p, float phase, float frequency) {
              vec2 q = p.xz * frequency;
              q.x += 0.35 * p.y;
              for (int index = 0; index < 5; index++) {
                q = abs(fract(q) - 0.5) * 2.0;
                if (q.x + q.y > 1.0) {
                  q = 1.0 - q.yx;
                }
                q *= 1.55;
              }
              float mirror = abs(sin(atan(p.z, p.x) * 6.0 + phase * 0.35));
              return clamp((1.0 - length(q - 0.5) * 1.7) * mirror, 0.0, 1.0);
            }

            float morphLabApollonianField(vec3 p, float phase, float frequency) {
              vec2 q = fract(p.xz * frequency + 0.5) - 0.5;
              float field = morphLabCircleStroke(q, vec2(0.0), 0.38, 0.018);
              float scale = 0.5;
              for (int index = 0; index < 4; index++) {
                vec2 offset = vec2(cos(float(index) * 1.57079632679), sin(float(index) * 1.57079632679)) * 0.19;
                field = max(field, morphLabCircleStroke(q, offset, 0.19 * scale + 0.06, 0.014));
                scale *= 0.62;
              }
              field = max(field, morphLabCircleStroke(q, vec2(0.0), 0.12 + 0.02 * sin(phase), 0.012));
              return clamp(field, 0.0, 1.0);
            }

            float morphLabKochHexField(vec3 p, float phase, float frequency) {
              vec2 q = morphLabFoldHex(p.xz * frequency + phase * 0.03);
              float edgeA = abs(q.y - 0.29);
              float edgeB = abs(q.x * 0.8660254 + q.y * 0.5 - 0.29);
              float edgeC = abs(q.x * 0.8660254 - q.y * 0.5 - 0.12);
              float snow = 1.0 - smoothstep(0.015, 0.07, min(edgeA, min(edgeB, edgeC)));
              return clamp(snow + 0.35 * morphLabFractalBreathField(vec3(q, p.y * 0.1), phase, 2.0), 0.0, 1.0);
            }

            float morphLabSquareTempleField(vec3 p, float phase, float frequency) {
              vec2 q = fract(p.xz * frequency + 0.5) - 0.5;
              float field = 0.0;
              float scale = 0.42;
              for (int index = 0; index < 5; index++) {
                vec2 rotated = vec2(q.x + q.y, q.x - q.y) * 0.70710678;
                field = max(field, morphLabBoxStroke(mix(q, rotated, mod(float(index), 2.0)), vec2(scale), 0.012));
                q = abs(q) * 1.45 - 0.23;
                scale *= 0.68;
              }
              return clamp(field + 0.18 * sin((p.x + p.y + p.z) * frequency + phase), 0.0, 1.0);
            }

            float morphLabApollonianFlowerField(vec3 p, float phase, float frequency) {
              float flower = morphLabFlowerOfLifeField(p, phase, frequency);
              float apollonian = morphLabApollonianField(p * 1.18, phase, frequency * 1.35);
              return clamp(max(flower, apollonian * 0.9), 0.0, 1.0);
            }

            float morphLabOvalNetField(vec3 p, float phase, float frequency) {
              vec2 q = fract(p.xz * frequency + 0.5) - 0.5;
              float breath = 0.08 * sin(phase + length(p) * 3.0);
              float eye = 1.0 - smoothstep(0.035, 0.09, abs(length(q / vec2(1.0, 0.48 + breath)) - 0.28));
              float pupil = 1.0 - smoothstep(0.035, 0.1, length(q));
              float veins = 1.0 - smoothstep(0.015, 0.055, abs(sin((q.x + q.y) * 28.0 + phase)));
              float nodes = 1.0 - smoothstep(0.02, 0.075, length(abs(q) - vec2(0.28, 0.12)));
              return clamp(max(max(eye, pupil * 0.8), max(veins * 0.35, nodes)), 0.0, 1.0);
            }

            float morphLabRadialBloomField(vec3 p, float phase, float frequency) {
              float radius = max(length(p.xz), 0.0001);
              float angle = atan(p.z, p.x);
              float zoom = log(radius + 0.02) * frequency - phase * 0.22;
              float petals = abs(sin(angle * 18.0 + sin(zoom * 2.0) + phase));
              float rings = abs(sin(zoom * 8.0 + phase));
              return clamp(pow(1.0 - petals * rings, 2.2), 0.0, 1.0);
            }

            float morphLabRibbonLatticeField(vec3 p, float phase, float frequency) {
              vec2 q = morphLabFoldHex(p.xz * frequency + phase * 0.04);
              float ribbon = 1.0 - smoothstep(0.035, 0.12, abs(q.y - 0.16 * sin(q.x * 18.0 + phase)));
              float scales = 1.0 - smoothstep(0.025, 0.08, abs(sin((q.x + q.y) * 20.0 - phase)));
              float vines = 1.0 - smoothstep(0.025, 0.11, abs(q.x + 0.22 * sin(q.y * 12.0 + phase)));
              return clamp(max(ribbon, max(scales * 0.45, vines * 0.55)), 0.0, 1.0);
            }

            float morphLabPersianCarpetField(vec3 p, float phase, float frequency) {
              vec2 q = p.xz * frequency;
              q += 0.16 * sin(q.yx * 2.7 + phase);
              vec2 tile = abs(fract(q + 0.5) - 0.5);
              float border = 1.0 - smoothstep(0.015, 0.075, min(tile.x, tile.y));
              float medallion = morphLabCircleStroke(tile, vec2(0.25), 0.19 + 0.03 * sin(phase), 0.018);
              float arabesque = 1.0 - smoothstep(0.025, 0.08, abs(sin((tile.x * tile.y) * 95.0 + phase)));
              return clamp(max(border, max(medallion, arabesque * 0.55)), 0.0, 1.0);
            }

            float morphLabGeometricGlyphField(vec3 p, float phase, float frequency) {
              vec2 q = abs(fract(p.xz * frequency + 0.5) - 0.5);
              float mask = morphLabBoxStroke(q - vec2(0.18, 0.05), vec2(0.18, 0.28), 0.02);
              float eyes = morphLabCircleStroke(q, vec2(0.16, 0.12), 0.07, 0.018);
              float halo = morphLabCircleStroke(q, vec2(0.0, 0.0), 0.42, 0.018);
              float glyph = 1.0 - smoothstep(0.02, 0.08, abs(q.x - 0.28 * sin(q.y * 9.0 + phase)));
              return clamp(max(max(mask, eyes), max(halo * 0.7, glyph * 0.55)), 0.0, 1.0);
            }

            float morphLabRadialRibbonCarpetField(vec3 p, float phase, float frequency) {
              float radialBloom = morphLabRadialBloomField(p, phase, frequency);
              float ribbon = morphLabRibbonLatticeField(p * 1.18, phase, frequency * 1.15);
              float carpet = morphLabPersianCarpetField(p * 0.9, phase, frequency * 0.85);
              return clamp(max(radialBloom * 0.85, max(ribbon * 0.75, carpet * 0.7)), 0.0, 1.0);
            }

            float morphLabRegularPolygonStroke(vec2 p, int sides, float radius, float width, float rotation) {
              float angle = atan(p.y, p.x) + rotation;
              float sector = 6.28318530718 / float(sides);
              float distanceToEdge = cos(floor(0.5 + angle / sector) * sector - angle) * length(p);
              return 1.0 - smoothstep(width, width * 2.2, abs(distanceToEdge - radius));
            }

            float morphLabRhombusStroke(vec2 p, float width) {
              p = abs(p);
              float edgeA = abs(p.x * 0.80901699 + p.y * 0.58778525 - 0.34);
              float edgeB = abs(p.x * 0.80901699 - p.y * 0.58778525 - 0.1);
              return 1.0 - smoothstep(width, width * 2.2, min(edgeA, edgeB));
            }

            float morphLabBowTieStroke(vec2 p, float width) {
              vec2 q = abs(p);
              float crossingA = abs(q.y - q.x * 0.72);
              float crossingB = abs(q.y + q.x * 0.72 - 0.38);
              float waist = morphLabCircleStroke(q, vec2(0.0), 0.14, width);
              return clamp(max(1.0 - smoothstep(width, width * 2.2, min(crossingA, crossingB)), waist), 0.0, 1.0);
            }

            float morphLabElongatedHexStroke(vec2 p, float width) {
              p.x *= 0.72;
              float hex = morphLabRegularPolygonStroke(p, 6, 0.34, width, 0.52359878);
              float spine = 1.0 - smoothstep(width, width * 2.2, abs(p.y));
              return clamp(max(hex, spine * 0.42), 0.0, 1.0);
            }

            float morphLabGirihField(int mode, vec3 p, float phase, float frequency) {
              vec2 q = fract(p.xz * frequency + 0.5) - 0.5;
              q += 0.08 * sin(q.yx * 5.0 + phase);
              float line = 0.018;
              if (mode == 22) {
                return morphLabRegularPolygonStroke(q, 10, 0.38, line, phase * 0.03);
              }
              if (mode == 23) {
                return morphLabRegularPolygonStroke(q, 5, 0.34, line, phase * 0.05);
              }
              if (mode == 24) {
                return morphLabRhombusStroke(q, line);
              }
              if (mode == 25) {
                return morphLabBowTieStroke(q, line);
              }
              if (mode == 26) {
                return morphLabElongatedHexStroke(q, line);
              }
              float selector = mod(floor((p.x + p.z) * frequency), 5.0);
              float decagon = morphLabRegularPolygonStroke(q, 10, 0.38, line, phase * 0.03);
              float pentagon = morphLabRegularPolygonStroke(q, 5, 0.34, line, phase * 0.05);
              float rhombus = morphLabRhombusStroke(q, line);
              float bowTie = morphLabBowTieStroke(q, line);
              float elongatedHex = morphLabElongatedHexStroke(q, line);
              return selector < 1.0 ? decagon : selector < 2.0 ? pentagon : selector < 3.0 ? rhombus : selector < 4.0 ? bowTie : elongatedHex;
            }

            float morphLabWallpaperField(int mode, vec3 p, float phase, float frequency) {
              vec2 q = p.xz * frequency;
              vec2 cell = fract(q + 0.5) - 0.5;
              vec2 mirrorCell = abs(cell);
              float line = 0.018;

              float p4m = max(
                morphLabBoxStroke(mirrorCell, vec2(0.34), line),
                1.0 - smoothstep(line, line * 2.2, min(abs(mirrorCell.x - mirrorCell.y), abs(mirrorCell.x + mirrorCell.y - 0.5)))
              );
              float p6m = max(
                morphLabRegularPolygonStroke(morphLabFoldHex(q * 0.58 + phase * 0.02), 6, 0.32, line, 0.52359878),
                morphLabFlowerOfLifeField(p * 0.78, phase, frequency)
              );
              float pmm = max(
                1.0 - smoothstep(line, line * 2.2, min(abs(cell.x), abs(cell.y))),
                morphLabBoxStroke(cell, vec2(0.42, 0.24), line)
              );
              float cmm = max(
                morphLabRhombusStroke(vec2(cell.x + cell.y, cell.x - cell.y) * 0.70710678, line),
                morphLabCircleStroke(mirrorCell, vec2(0.25), 0.18, line)
              );
              float p4g = max(
                morphLabBoxStroke(cell + 0.12 * sin(cell.yx * 8.0 + phase), vec2(0.36), line),
                1.0 - smoothstep(line, line * 2.2, abs(cell.x + cell.y + 0.22 * sin(phase)))
              );
              float p3m1 = max(
                morphLabSierpinskiField(p * 0.95, phase, frequency),
                morphLabRegularPolygonStroke(morphLabFoldHex(q * 0.5), 3, 0.31, line, phase * 0.03)
              );

              if (mode == 28) {
                return clamp(p4m, 0.0, 1.0);
              }
              if (mode == 29) {
                return clamp(p6m, 0.0, 1.0);
              }
              if (mode == 30) {
                return clamp(pmm, 0.0, 1.0);
              }
              if (mode == 31) {
                return clamp(cmm, 0.0, 1.0);
              }
              if (mode == 32) {
                return clamp(p4g, 0.0, 1.0);
              }
              if (mode == 33) {
                return clamp(p3m1, 0.0, 1.0);
              }
              return clamp(max(p6m * 0.85, max(p4m * 0.75, max(cmm * 0.65, p3m1 * 0.55))), 0.0, 1.0);
            }

            float morphLabArabicStarField(int mode, vec3 p, float phase, float frequency) {
              vec2 q = fract(p.xz * frequency + 0.5) - 0.5;
              float radius = max(length(q), 0.0001);
              float angle = atan(q.y, q.x);
              float points = 8.0;
              if (mode == 36) {
                points = 10.0;
              } else if (mode == 37) {
                points = 12.0;
              } else if (mode == 38) {
                points = 16.0;
              }

              float starRadius = 0.27 + 0.11 * abs(cos(angle * points * 0.5 + phase * 0.06));
              float star = 1.0 - smoothstep(0.018, 0.06, abs(radius - starRadius));
              float rosette = morphLabCircleStroke(q, vec2(0.0), 0.36, 0.018);
              float spokes = 1.0 - smoothstep(0.018, 0.07, abs(sin(angle * points + phase * 0.08)) * radius);
              float polygon = morphLabRegularPolygonStroke(q, int(points), 0.33, 0.016, phase * 0.02);
              float recursive = morphLabRegularPolygonStroke(q * 1.75, int(points * 0.5), 0.33, 0.014, -phase * 0.025);

              if (mode == 39) {
                vec2 qTwelve = fract(p.xz * frequency * 0.92 + 0.5) - 0.5;
                float radiusTwelve = max(length(qTwelve), 0.0001);
                float angleTwelve = atan(qTwelve.y, qTwelve.x);
                float twelve = max(
                  1.0 - smoothstep(0.018, 0.06, abs(radiusTwelve - (0.27 + 0.11 * abs(cos(angleTwelve * 6.0 + phase * 0.06))))),
                  morphLabRegularPolygonStroke(qTwelve, 12, 0.33, 0.016, phase * 0.02)
                );

                vec2 qSixteen = fract(p.xz * frequency * 1.18 + 0.5) - 0.5;
                float radiusSixteen = max(length(qSixteen), 0.0001);
                float angleSixteen = atan(qSixteen.y, qSixteen.x);
                float sixteen = max(
                  1.0 - smoothstep(0.018, 0.06, abs(radiusSixteen - (0.27 + 0.11 * abs(cos(angleSixteen * 8.0 + phase * 0.06))))),
                  morphLabRegularPolygonStroke(qSixteen, 16, 0.33, 0.016, phase * 0.02)
                );

                float eight = max(max(star, rosette * 0.7), max(spokes * 0.5, polygon));
                return clamp(max(eight * 0.72, max(twelve * 0.85, sixteen * 0.62)), 0.0, 1.0);
              }
              return clamp(max(max(star, rosette * 0.7), max(spokes * 0.5, max(polygon, recursive * 0.5))), 0.0, 1.0);
            }

            float morphLabTessellationField(int mode, vec3 p, float phase, float frequency) {
              if (mode == 5) {
                vec2 folded = morphLabFoldSquare(p.xz * frequency + phase * 0.08);
                return clamp(1.0 - length(folded) * 2.1 + 0.25 * sin(p.y * frequency + phase), 0.0, 1.0);
              }
              if (mode == 6) {
                vec2 folded = morphLabFoldHex(p.xz * frequency + phase * 0.07);
                return clamp(1.0 - length(folded) * 2.4 + 0.22 * cos(p.y * frequency - phase), 0.0, 1.0);
              }
              if (mode == 7) {
                return morphLabTruchetField(p, phase, frequency);
              }
              if (mode == 8) {
                return morphLabDomainWarpField(p, phase, frequency);
              }
              if (mode == 9) {
                return morphLabTunnelField(p, phase, frequency);
              }
              if (mode == 10) {
                return morphLabFlowerOfLifeField(p, phase, frequency);
              }
              if (mode == 11) {
                return morphLabSierpinskiField(p, phase, frequency);
              }
              if (mode == 12) {
                return morphLabApollonianField(p, phase, frequency);
              }
              if (mode == 13) {
                return morphLabKochHexField(p, phase, frequency);
              }
              if (mode == 14) {
                return morphLabSquareTempleField(p, phase, frequency);
              }
              if (mode == 15) {
                return morphLabApollonianFlowerField(p, phase, frequency);
              }
              if (mode == 16) {
                return morphLabOvalNetField(p, phase, frequency);
              }
              if (mode == 17) {
                return morphLabRadialBloomField(p, phase, frequency);
              }
              if (mode == 18) {
                return morphLabRibbonLatticeField(p, phase, frequency);
              }
              if (mode == 19) {
                return morphLabPersianCarpetField(p, phase, frequency);
              }
              if (mode == 20) {
                return morphLabGeometricGlyphField(p, phase, frequency);
              }
              if (mode == 21) {
                return morphLabRadialRibbonCarpetField(p, phase, frequency);
              }
              if (mode >= 22 && mode <= 27) {
                return morphLabGirihField(mode, p, phase, frequency);
              }
              if (mode >= 28 && mode <= 34) {
                return morphLabWallpaperField(mode, p, phase, frequency);
              }
              if (mode >= 35 && mode <= 39) {
                return morphLabArabicStarField(mode, p, phase, frequency);
              }
              return morphLabTunnelField(p, phase, frequency);
            }

            vec3 morphLabTessellationOffset(vec3 p, float field, float phase, float displacement, float frequency) {
              vec3 direction = normalize(vec3(
                sin(p.y * frequency + phase),
                cos(p.z * frequency * 1.3 - phase),
                sin(p.x * frequency * 1.1 + phase * 0.7)
              ) + normalize(p + vec3(0.0001)) * 0.7);
              return direction * displacement * field;
            }
  `;
}

// CPU-side layout used by MorphLab's volumetric kaleidoscope mode. Callers
// provide instance roots whose first child is the centered splat subject.
export function applyVolumetricKaleidoscopeLayout(instanceRoots, settings) {
  const activeCount = Math.min(settings.instanceCount, instanceRoots.length);
  const sectorAngle = activeCount > 0 ? Math.PI * 2 / activeCount : 0;
  const center = new THREE.Vector3(settings.centerX, settings.centerY, settings.centerZ);
  const phase = THREE.MathUtils.degToRad(settings.phaseDegrees);
  for (let index = 0; index < instanceRoots.length; index++) {
    const root = instanceRoots[index];
    if (!root) continue;
    root.visible = index < activeCount;
    if (!root.visible) continue;
    const mirrored = settings.mirrorAlternateInstances && index % 2 === 1;
    root.position.copy(center);
    root.scale.set(1, 1, 1);
    root.rotation.copy(axisRotation(settings.axis, index * sectorAngle));
    const subject = root.children[0];
    if (!subject) continue;
    subject.position.copy(center).multiplyScalar(-1);
    subject.rotation.copy(axisRotation(settings.axis, mirrored ? phase : -phase));
    subject.scale.set(1, 1, 1);
    if (mirrored) subject.scale[settings.axis === "x" ? "y" : "x"] = -1;
  }
}

function axisRotation(axis, angle) {
  if (axis === "x") return new THREE.Euler(angle, 0, 0, "YXZ");
  if (axis === "y") return new THREE.Euler(0, angle, 0, "YXZ");
  if (axis === "z") return new THREE.Euler(0, 0, angle, "YXZ");
  return new THREE.Euler(angle * 0.5, angle, angle * 0.75, "YXZ");
}
