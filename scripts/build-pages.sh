#!/bin/sh
set -eu

rm -rf dist
mkdir -p dist
cp -R viewer/. dist/

