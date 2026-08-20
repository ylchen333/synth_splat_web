#!/usr/bin/env python3
"""Turn a Rekordbox XML export into a SynthSplat analysis manifest."""

from __future__ import annotations

import argparse
from math import gcd
import json
import math
from pathlib import Path
import sys
from typing import Any
from urllib.parse import unquote, urlparse
import xml.etree.ElementTree as ET


GENRES = {
    "rock", "pop", "alternative", "indie", "electronic", "dance", "alternative rock",
    "jazz", "metal", "classic rock", "soul", "indie rock", "electronica", "folk", "punk",
    "blues", "hard rock", "ambient", "experimental", "Hip-Hop", "country", "funk", "electro",
    "heavy metal", "Progressive rock", "rnb", "indie pop", "House",
}
MOODS = {"beautiful", "chillout", "Mellow", "chill", "party", "easy listening", "sexy", "catchy", "sad", "happy"}
INSTRUMENTS = {"female vocalists", "male vocalists", "instrumental", "female vocalist", "guitar", "acoustic"}


def location_to_path(location: str) -> Path | None:
    """Decode Rekordbox file URLs on Windows, macOS, and Linux."""
    if not location:
        return None
    parsed = urlparse(location)
    if parsed.scheme and parsed.scheme != "file":
        return None
    raw = unquote(parsed.path if parsed.scheme else location)
    if parsed.netloc and parsed.netloc not in {"", "localhost"}:
        raw = f"//{parsed.netloc}{raw}"
    if len(raw) >= 3 and raw[0] == "/" and raw[2] == ":":
        raw = raw[1:]
    return Path(raw)


def number(value: str | None, kind: type[int] | type[float], default: int | float = 0) -> int | float:
    try:
        return kind(value) if value not in {None, ""} else default
    except (TypeError, ValueError):
        return default


def parse_rekordbox(xml_path: Path) -> list[dict[str, Any]]:
    root = ET.parse(xml_path).getroot()
    tracks: list[dict[str, Any]] = []
    for node in root.findall("./COLLECTION/TRACK"):
        location = node.get("Location", "")
        audio_path = location_to_path(location)
        tempos = [
            {
                "start": number(item.get("Inizio"), float),
                "bpm": number(item.get("Bpm"), float),
                "meter": item.get("Metro", ""),
                "beat": number(item.get("Battito"), int),
            }
            for item in node.findall("TEMPO")
        ]
        tracks.append({
            "id": node.get("TrackID", ""),
            "name": node.get("Name", ""),
            "artist": node.get("Artist", ""),
            "album": node.get("Album", ""),
            "genre": node.get("Genre", ""),
            "comments": node.get("Comments", ""),
            "duration_seconds": number(node.get("TotalTime"), float),
            "rekordbox": {
                "bpm": number(node.get("AverageBpm"), float),
                "key": node.get("Tonality", ""),
                "rating": number(node.get("Rating"), int),
                "play_count": number(node.get("PlayCount"), int),
                "tempos": tempos,
            },
            "source": {
                "location": location,
                "path": str(audio_path) if audio_path else None,
                "exists": bool(audio_path and audio_path.is_file()),
            },
        })
    return tracks


def _finite(value: Any, default: float = 0.0) -> float:
    result = float(value)
    return result if math.isfinite(result) else default


def load_mono(path: Path, sample_rate: int) -> Any:
    """Decode with SoundFile and resample without librosa's platform audio loader."""
    try:
        import numpy as np
        import soundfile as sf
        from scipy.signal import resample_poly
    except ImportError as error:
        raise RuntimeError("audio decoding requires the preprocessing dependencies") from error
    samples, source_rate = sf.read(path, dtype="float32", always_2d=True)
    mono = np.mean(samples, axis=1, dtype=np.float32)
    if source_rate != sample_rate:
        divisor = gcd(source_rate, sample_rate)
        mono = resample_poly(mono, sample_rate // divisor, source_rate // divisor).astype(np.float32)
    return mono


def analyze_audio(path: Path) -> dict[str, Any]:
    try:
        import librosa
        import numpy as np
    except ImportError as error:
        raise RuntimeError("audio analysis requires: pip install -r preprocess/requirements.txt") from error

    sample_rate = 22050
    samples = load_mono(path, sample_rate)
    if samples.size == 0:
        raise RuntimeError("decoded audio is empty")
    tempo, beats = librosa.beat.beat_track(y=samples, sr=sample_rate)
    chroma = librosa.feature.chroma_cqt(y=samples, sr=sample_rate)
    rms = librosa.feature.rms(y=samples)[0]
    centroid = librosa.feature.spectral_centroid(y=samples, sr=sample_rate)[0]
    rolloff = librosa.feature.spectral_rolloff(y=samples, sr=sample_rate)[0]
    zcr = librosa.feature.zero_crossing_rate(samples)[0]
    pitch_classes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    chroma_mean = np.mean(chroma, axis=1)
    dominant = int(np.argmax(chroma_mean))
    return {
        "duration_seconds": _finite(librosa.get_duration(y=samples, sr=sample_rate)),
        "tempo_bpm": _finite(np.asarray(tempo).reshape(-1)[0]),
        "beat_times": [round(_finite(v), 4) for v in librosa.frames_to_time(beats, sr=sample_rate)],
        "rms": {"mean": _finite(np.mean(rms)), "peak": _finite(np.max(rms))},
        "spectral_centroid_hz": _finite(np.mean(centroid)),
        "spectral_rolloff_hz": _finite(np.mean(rolloff)),
        "zero_crossing_rate": _finite(np.mean(zcr)),
        "chroma": {"dominant": pitch_classes[dominant], "mean": [_finite(v) for v in chroma_mean]},
    }


def best_tag(tags: list[dict[str, Any]], allowed: set[str]) -> dict[str, Any]:
    candidates = [tag for tag in tags if tag["label"] in allowed]
    return max(candidates, key=lambda tag: tag["confidence"], default={"label": "unknown", "confidence": 0.0})


def _musicnn_features(path: Path) -> Any:
    """Reproduce Essentia's documented TensorflowInputMusiCNN features."""
    try:
        import numpy as np
        from scipy.signal.windows import hann
    except ImportError as error:
        raise RuntimeError("MusiCNN analysis requires the preprocessing dependencies") from error

    samples = load_mono(path, 16000)
    frame_size, hop_size, band_count = 512, 256, 96
    frame_count = 1 + (samples.size - frame_size) // hop_size
    frames = np.lib.stride_tricks.sliding_window_view(samples, frame_size)[::hop_size][:frame_count]
    spectrum = np.abs(np.fft.rfft(frames * hann(frame_size, sym=False), axis=1)) ** 2

    # Slaney mel scale and unit-area triangular filters, matching Essentia's
    # warpingFormula='slaneyMel' and normalize='unit_tri' configuration.
    def hz_to_mel(frequencies: Any) -> Any:
        frequencies = np.asarray(frequencies, dtype=np.float64)
        mels = frequencies / (200.0 / 3.0)
        high = frequencies >= 1000.0
        mels[high] = 15.0 + np.log(frequencies[high] / 1000.0) / (np.log(6.4) / 27.0)
        return mels

    def mel_to_hz(mels: Any) -> Any:
        mels = np.asarray(mels, dtype=np.float64)
        frequencies = (200.0 / 3.0) * mels
        high = mels >= 15.0
        frequencies[high] = 1000.0 * np.exp((np.log(6.4) / 27.0) * (mels[high] - 15.0))
        return frequencies

    mel_edges = mel_to_hz(np.linspace(hz_to_mel([0.0])[0], hz_to_mel([8000.0])[0], band_count + 2))
    fft_frequencies = np.linspace(0.0, 8000.0, frame_size // 2 + 1)
    ramps = mel_edges[:, None] - fft_frequencies[None, :]
    widths = np.diff(mel_edges)
    filters = np.maximum(0.0, np.minimum(-ramps[:-2] / widths[:-1, None], ramps[2:] / widths[1:, None]))
    filters *= (2.0 / (mel_edges[2:] - mel_edges[:-2]))[:, None]
    mel = filters @ spectrum.T
    bands = np.log10(1.0 + 10000.0 * mel.T).astype(np.float32)
    patch_size = 187
    patch_count = bands.shape[0] // patch_size
    if patch_count == 0:
        raise RuntimeError("audio is shorter than one MusiCNN patch (about 3 seconds)")
    return bands[: patch_count * patch_size].reshape(patch_count, patch_size, 96)


def classify_musicnn(path: Path, model_path: Path) -> dict[str, Any]:
    try:
        import numpy as np
        import onnxruntime as ort
    except ImportError as error:
        raise RuntimeError("MusiCNN ONNX analysis requires onnxruntime") from error

    metadata_path = model_path.with_suffix(".json")
    if not metadata_path.is_file():
        raise RuntimeError(f"model metadata not found: {metadata_path}")
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    classes = metadata.get("classes", [])
    session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
    model_input = session.get_inputs()[0]
    patches = _musicnn_features(path)
    shape = model_input.shape
    if len(shape) == 4:
        patches = np.expand_dims(patches, axis=2)
    output = session.get_outputs()[0].name
    predictions = session.run([output], {model_input.name: patches})[0]
    scores = np.mean(predictions, axis=0)
    tags = sorted(
        ({"label": label, "confidence": _finite(scores[index])} for index, label in enumerate(classes)),
        key=lambda tag: tag["confidence"], reverse=True,
    )
    return {
        "genre": best_tag(tags, GENRES),
        "mood": best_tag(tags, MOODS),
        "instrument": best_tag(tags, INSTRUMENTS),
        "top_tags": tags[:10],
        "model": metadata.get("name", model_path.stem),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("xml", type=Path, help="Rekordbox XML export")
    parser.add_argument("-o", "--output", type=Path, default=Path("preprocess/analysis.json"))
    parser.add_argument("--metadata-only", action="store_true", help="parse XML without opening audio files")
    parser.add_argument("--classification-only", action="store_true", help="skip librosa descriptors and run only MusiCNN")
    parser.add_argument("--musicnn-model", type=Path, help="optional msd-musicnn-1.onnx model")
    args = parser.parse_args()

    tracks = parse_rekordbox(args.xml)
    analyzed = failed = missing = 0
    for index, track in enumerate(tracks, 1):
        path_text = track["source"]["path"]
        if args.metadata_only:
            track["status"] = "metadata-only"
            continue
        if not track["source"]["exists"] or not path_text:
            track["status"] = "audio-missing"
            missing += 1
            continue
        print(f"[{index}/{len(tracks)}] {track['name']}", file=sys.stderr)
        try:
            audio_path = Path(path_text)
            if not args.classification_only:
                track["analysis"] = analyze_audio(audio_path)
            if args.musicnn_model:
                track["classification"] = classify_musicnn(audio_path, args.musicnn_model)
            track["status"] = "analyzed"
            analyzed += 1
        except Exception as error:  # preserve other tracks when one decoder/model fails
            track["status"] = "analysis-failed"
            track["error"] = str(error)
            failed += 1

    manifest = {
        "schema_version": 1,
        "source": str(args.xml.resolve()),
        "summary": {"tracks": len(tracks), "analyzed": analyzed, "missing": missing, "failed": failed},
        "tracks": tracks,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {args.output} ({len(tracks)} tracks; {analyzed} analyzed, {missing} missing, {failed} failed)")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
