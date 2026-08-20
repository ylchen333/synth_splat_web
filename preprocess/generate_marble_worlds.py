#!/usr/bin/env python3
"""Create one Marble world request per classified track."""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
from pathlib import Path
import re
import sys
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


API_ROOT = "https://api.worldlabs.ai/marble/v1"
MAX_PROMPT = 2000


def load_dotenv(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:56] or "untitled"


def compact(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("â€“", "-").replace("â€™", "'")).strip()


def track_direction(track: dict[str, Any]) -> str:
    classification = track.get("classification") or {}
    genre = classification.get("genre") or {"label": track.get("genre") or "unknown", "confidence": 0}
    mood = classification.get("mood") or {"label": "unknown", "confidence": 0}
    instrument = classification.get("instrument") or {"label": "unknown", "confidence": 0}
    top = classification.get("top_tags") or []
    labels = [str(tag.get("label", "")) for tag in top[:5] if tag.get("label")]
    genre_label = str(genre.get("label", "unknown"))
    mood_label = str(mood.get("label", "unknown"))

    scene = "a monumental neon rail yard with converging tracks and a deep central vanishing point"
    if any(tag in {"ambient", "chill", "chillout", "Mellow"} for tag in labels + [mood_label]):
        scene = "a vast industrial canal beneath suspended skybridges, still black water and slow luminous haze"
    elif any(tag in {"rock", "metal", "hard rock", "heavy metal"} for tag in labels + [genre_label]):
        scene = "a severe stepped obsidian ziggurat plaza with monumental brutalist slabs"
    elif any(tag in {"House", "dance", "electro", "electronic", "electronica"} for tag in labels + [genre_label]):
        scene = "a symmetrical subterranean transit nave with a crimson central axis and towering geometric pylons"

    accent = "crimson and sodium amber"
    if mood_label in {"chill", "chillout", "Mellow", "sad"} or "ambient" in labels:
        accent = "ice cyan, phosphor emerald, and restrained amber"
    elif mood_label in {"happy", "party", "catchy"} or "dance" in labels:
        accent = "laser vermillion, saturated amber, and sharp xenon-white"

    return compact(
        f"Song-specific direction for '{track.get('name', 'Untitled')}': Build {scene}. "
        f"The analysis indicates genre {genre_label} ({float(genre.get('confidence', 0)):.0%}), "
        f"mood {mood_label}, and instrumentation {instrument.get('label', 'unknown')}; "
        f"leading tags are {', '.join(labels) or 'unknown'}. Let those qualities control spatial rhythm, "
        f"density, with a {accent} accent palette. Make this world visually distinct for this song."
    )


def compose_prompt(base_prompt: str, track: dict[str, Any]) -> str:
    direction = track_direction(track)
    style = compact(base_prompt)
    prefix = direction + " Base visual specification: "
    room = MAX_PROMPT - len(prefix)
    if room <= 0:
        return direction[:MAX_PROMPT]
    excerpt = style[:room]
    if len(style) > room and " " in excerpt:
        excerpt = excerpt.rsplit(" ", 1)[0]
    return (prefix + excerpt)[:MAX_PROMPT]


def classification_seed(track: dict[str, Any]) -> int:
    """Create a stable seed from the semantic classification, not the track name."""
    classification = track.get("classification") or {}
    normalized = {
        "genre": classification.get("genre") or {},
        "mood": classification.get("mood") or {},
        "instrument": classification.get("instrument") or {},
        "top_tags": classification.get("top_tags") or [],
    }
    encoded = json.dumps(normalized, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return int.from_bytes(hashlib.sha256(encoded).digest()[:4], "big")


def choose_reference(track: dict[str, Any], fixed: Path | None, directory: Path) -> tuple[Path, int]:
    seed = classification_seed(track)
    if fixed:
        return fixed, seed
    images = sorted(
        (path for path in directory.iterdir() if path.is_file() and path.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}),
        key=lambda path: path.name.casefold(),
    )
    if not images:
        raise RuntimeError(f"no supported reference images found in {directory}")
    return images[seed % len(images)], seed


class MarbleClient:
    def __init__(self, api_key: str) -> None:
        self.api_key = api_key

    def request_json(self, method: str, path: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = Request(
            API_ROOT + path,
            data=body,
            method=method,
            headers={"WLT-Api-Key": self.api_key, "Content-Type": "application/json"},
        )
        try:
            with urlopen(request, timeout=60) as response:
                return json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Marble API returned HTTP {error.code}: {detail}") from error
        except URLError as error:
            raise RuntimeError(f"Marble API request failed: {error.reason}") from error

    def upload_image(self, path: Path) -> str:
        prepared = self.request_json("POST", "/media-assets:prepare_upload", {
            "file_name": path.name[:64], "kind": "image", "extension": path.suffix.lstrip(".").lower(),
            "metadata": {"purpose": "synthsplat-style-reference"},
        })
        media = prepared["media_asset"]
        media_id = media.get("media_asset_id") or media.get("id")
        upload = prepared["upload_info"]
        headers = dict(upload.get("required_headers") or {})
        headers.setdefault("Content-Type", mimetypes.guess_type(path.name)[0] or "application/octet-stream")
        request = Request(upload["upload_url"], data=path.read_bytes(), method=upload.get("upload_method", "PUT"), headers=headers)
        with urlopen(request, timeout=180) as response:
            response.read()
        if not media_id:
            raise RuntimeError("prepare_upload response did not contain a media asset ID")
        return str(media_id)

    def generate(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self.request_json("POST", "/worlds:generate", payload)

    def wait(self, operation_id: str, poll_seconds: int, timeout_seconds: int) -> dict[str, Any]:
        deadline = time.monotonic() + timeout_seconds
        while time.monotonic() < deadline:
            operation = self.request_json("GET", f"/operations/{operation_id}")
            if operation.get("done"):
                if operation.get("error"):
                    raise RuntimeError(f"world generation failed: {operation['error']}")
                return operation
            progress = (operation.get("metadata") or {}).get("progress") or {}
            print(f"  {progress.get('status', 'IN_PROGRESS')}: {progress.get('description', '')}", file=sys.stderr)
            time.sleep(poll_seconds)
        raise TimeoutError(f"operation {operation_id} did not finish within {timeout_seconds} seconds")


def download_world_assets(world: dict[str, Any], track_name: str, output_root: Path) -> dict[str, str]:
    folder = output_root / slugify(track_name)
    folder.mkdir(parents=True, exist_ok=True)
    saved: dict[str, str] = {}
    assets = world.get("assets") or {}
    urls = {
        "world.spz": ((assets.get("splats") or {}).get("spz_urls") or {}).get("full_res"),
        "panorama.png": (assets.get("imagery") or {}).get("pano_url"),
        "thumbnail.png": assets.get("thumbnail_url"),
    }
    for file_name, url in urls.items():
        if not url:
            continue
        destination = folder / file_name
        with urlopen(str(url), timeout=300) as response:
            destination.write_bytes(response.read())
        saved[file_name] = str(destination)
    metadata = folder / "world.json"
    metadata.write_text(json.dumps(world, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    saved["world.json"] = str(metadata)
    return saved


def make_payload(track: dict[str, Any], prompt: str, model: str, media_id: str | None) -> dict[str, Any]:
    display_name = f"{track.get('name', 'Untitled')} - SynthSplat"[:64]
    labels = [str(item.get("label")) for item in (track.get("classification") or {}).get("top_tags", [])[:5]]
    world_prompt: dict[str, Any] = {"type": "text", "text_prompt": prompt, "disable_recaption": True}
    if media_id:
        world_prompt = {
            "type": "image",
            "image_prompt": {"source": "media_asset", "media_asset_id": media_id},
            "text_prompt": prompt,
            "disable_recaption": True,
        }
    return {
        "display_name": display_name,
        "model": model,
        "world_prompt": world_prompt,
        "tags": [slugify(label)[:32] for label in labels if label][:10],
        "permission": {"public": False},
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("analysis", type=Path, help="classified analysis JSON")
    parser.add_argument("--prompt", type=Path, default=Path("style_ref/prompt.txt"))
    parser.add_argument("--reference-image", type=Path, help="fixed image override; default selects per song")
    parser.add_argument("--reference-dir", type=Path, default=Path("style_ref/imgs"))
    parser.add_argument("--output", type=Path, default=Path("preprocess/marble_requests.json"))
    parser.add_argument("--model", choices=["marble-1.0-draft", "marble-1.0", "marble-1.1", "marble-1.1-plus"], default="marble-1.1")
    parser.add_argument("--text-only", action="store_true", help="do not upload or attach the reference image")
    parser.add_argument("--submit", action="store_true", help="make paid world-generation requests")
    parser.add_argument("--wait", action="store_true", help="poll every submitted operation until it completes")
    parser.add_argument("--download-assets", action="store_true", help="download full SPZ, panorama, and metadata after completion")
    parser.add_argument("--worlds-dir", type=Path, default=Path("preprocess/worlds"))
    parser.add_argument("--poll-seconds", type=int, default=15)
    parser.add_argument("--timeout-seconds", type=int, default=1800)
    args = parser.parse_args()
    if args.download_assets and not (args.submit and args.wait):
        parser.error("--download-assets requires --submit --wait")

    analysis = json.loads(args.analysis.read_text(encoding="utf-8"))
    base_prompt = args.prompt.read_text(encoding="utf-8-sig")
    if not args.text_only and args.reference_image and not args.reference_image.is_file():
        raise SystemExit(f"reference image not found: {args.reference_image}")
    if not args.text_only and not args.reference_image and not args.reference_dir.is_dir():
        raise SystemExit(f"reference image directory not found: {args.reference_dir}")
    tracks = analysis.get("tracks") or []
    if not tracks:
        raise SystemExit("analysis contains no tracks")

    client = None
    uploaded_images: dict[Path, str] = {}
    if args.submit:
        load_dotenv(Path(".env"))
        api_key = os.environ.get("MARBLE_API") or os.environ.get("WLT_API_KEY")
        if not api_key:
            raise SystemExit("set MARBLE_API or WLT_API_KEY before using --submit")
        client = MarbleClient(api_key)

    records = []
    for index, track in enumerate(tracks, 1):
        prompt = compose_prompt(base_prompt, track)
        reference = None
        seed = classification_seed(track)
        media_id = None
        if not args.text_only:
            reference, seed = choose_reference(track, args.reference_image, args.reference_dir)
            if reference.stat().st_size > 20 * 1024 * 1024:
                raise RuntimeError(f"reference image exceeds Marble's 20 MB limit: {reference}")
            if client:
                if reference not in uploaded_images:
                    print(f"Uploading style reference: {reference}", file=sys.stderr)
                    uploaded_images[reference] = client.upload_image(reference)
                media_id = uploaded_images[reference]
            else:
                media_id = "<uploaded-on-submit>"
        payload = make_payload(track, prompt, args.model, media_id)
        record: dict[str, Any] = {
            "track_id": track.get("id"),
            "track_name": track.get("name"),
            "classification_seed": seed,
            "reference_image": str(reference) if reference else None,
            "request": payload,
        }
        if client:
            print(f"[{index}/{len(tracks)}] Generating {track.get('name')}", file=sys.stderr)
            operation = client.generate(payload)
            record["operation"] = operation
            if args.wait:
                record["operation"] = client.wait(operation["operation_id"], args.poll_seconds, args.timeout_seconds)
                record["world"] = record["operation"].get("response")
                if args.download_assets and record["world"]:
                    record["downloaded"] = download_world_assets(record["world"], str(track.get("name", "Untitled")), args.worlds_dir)
        records.append(record)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps({"worlds": records}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    mode = "submitted" if args.submit else "dry-run"
    print(f"Wrote {args.output} ({len(records)} per-song requests, {mode})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
