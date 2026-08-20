#!/bin/sh
set -eu

rm -rf dist
mkdir -p dist
cp -R viewer/. dist/
mkdir -p dist/worlds
cp preprocess/worlds/rotheworld-audio/world.spz dist/worlds/aerotheworld.spz
cp preprocess/worlds/fall-in-love-music-video/world.spz dist/worlds/fall-in-love.spz
cp preprocess/worlds/hardx-official-audio/world.spz dist/worlds/hardx.spz
cp preprocess/worlds/yaego-ku-ka-ketamina/world.spz dist/worlds/ketamina.spz

