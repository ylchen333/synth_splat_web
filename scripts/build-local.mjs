import { cp, copyFile, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(projectRoot, "viewer");
const output = path.join(projectRoot, "local");

const worlds = {
  "aerotheworld.spz": "rotheworld-audio",
  "fall-in-love.spz": "fall-in-love-music-video",
  "hardx.spz": "hardx-official-audio",
  "ketamina.spz": "yaego-ku-ka-ketamina",
};

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(source, output, { recursive: true });

const worldsOutput = path.join(output, "worlds");
await mkdir(worldsOutput, { recursive: true });

for (const [fileName, directory] of Object.entries(worlds)) {
  await copyFile(
    path.join(projectRoot, "preprocess", "worlds", directory, "world.spz"),
    path.join(worldsOutput, fileName),
  );
}

console.log(`Local build created at ${output}`);
