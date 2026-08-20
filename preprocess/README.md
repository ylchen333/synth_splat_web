# Setlist preprocessing

`analyze_setlist.py` parses a Rekordbox XML collection and writes a JSON manifest. When the
referenced audio files are available it computes full-track tempo, beat times, loudness,
spectral descriptors, and chroma with librosa.

Parse metadata without installing audio dependencies:

```powershell
python preprocess/analyze_setlist.py preprocess/yaego_others_sample.xml --metadata-only
```

For audio analysis, use the project's Conda environment:

```powershell
conda activate synthsplat-preprocess
python -m pip install -r preprocess/requirements.txt
python preprocess/analyze_setlist.py preprocess/yaego_others_sample.xml
```

For genre, mood, and instrument tags on Windows, download both `msd-musicnn-1.onnx` and
`msd-musicnn-1.json` from Essentia's official model repository, then run:

```powershell
python preprocess/analyze_setlist.py preprocess/yaego_others_sample.xml `
  --classification-only `
  --musicnn-model preprocess/models/msd-musicnn-1.onnx
```

The Windows classifier reproduces Essentia's documented MusiCNN input pipeline with NumPy
and SciPy, then runs the official model with ONNX Runtime. Native `essentia-tensorflow`
wheels are not published for Windows.

Missing audio files are recorded as `audio-missing` rather than aborting the collection.

## Generate Marble worlds

Preview one image-plus-text request per classified song without spending credits:

```powershell
python preprocess/generate_marble_worlds.py preprocess/yaego_others_analysis.json
```

Submit the requests and wait for the completed worlds:

```powershell
python preprocess/generate_marble_worlds.py preprocess/yaego_others_analysis.json `
  --submit --wait --download-assets
```

The script reads `MARBLE_API` from `.env`. By default, a stable hash of each song's genre,
mood, instrumentation, confidences, and top tags selects an image from `style_ref/imgs`.
Each distinct selected image is uploaded once and reused. Use `--reference-image PATH` to
force one image for every song, or `--text-only` to omit image conditioning. Because Marble accepts at most 2,000 prompt
characters, each prompt begins with the track classification and then includes a compacted
excerpt of `style_ref/prompt.txt`. Downloads are stored in one subdirectory per song under
`preprocess/worlds`.
