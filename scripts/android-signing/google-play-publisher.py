#!/usr/bin/env python3
"""Keyless Google Play Developer API helper using OAuth access_token from WIF."""

import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

API_BASE = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications"
UPLOAD_BASE = "https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications"


def _token() -> str:
    token = os.environ.get("PLAY_ACCESS_TOKEN", "").strip()
    if not token:
        raise SystemExit("ERROR: PLAY_ACCESS_TOKEN is missing.")
    return token


def _req(url: str, method: str = "GET", body: bytes | None = None, content_type: str = "application/json") -> dict:
    headers = {"Authorization": f"Bearer {_token()}"}
    if body is not None:
        headers["Content-Type"] = content_type
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            raw = resp.read().decode("utf-8", errors="replace").strip()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace").strip()
        # Never print tokens; Google API error payloads contain only error metadata.
        print(f"HTTP {exc.code} on {method} {url}", file=sys.stderr)
        if detail:
            print(detail[:2000], file=sys.stderr)
        raise SystemExit(1)


def _json_req(url: str, method: str = "GET", payload: dict | None = None) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    return _req(url, method=method, body=data, content_type="application/json")


def _collect_existing_codes(package: str, edit_id: str) -> set[int]:
    codes: set[int] = set()
    bundles = _json_req(f"{API_BASE}/{package}/edits/{edit_id}/bundles")
    for b in bundles.get("bundles", []):
        if "versionCode" in b:
            codes.add(int(b["versionCode"]))
    apks = _json_req(f"{API_BASE}/{package}/edits/{edit_id}/apks")
    for a in apks.get("apks", []):
        if "versionCode" in a:
            codes.add(int(a["versionCode"]))
    tracks = _json_req(f"{API_BASE}/{package}/edits/{edit_id}/tracks")
    for t in tracks.get("tracks", []):
        track_name = t.get("track", "unknown")
        releases = []
        for r in t.get("releases", []):
            rcodes = [int(c) for c in r.get("versionCodes", [])]
            codes.update(rcodes)
            releases.append({"name": r.get("name"), "status": r.get("status"), "versionCodes": rcodes})
        print(f"Track {track_name}: {json.dumps(releases)}")
    return codes


def _delete_edit(package: str, edit_id: str) -> None:
    try:
        _json_req(f"{API_BASE}/{package}/edits/{edit_id}", method="DELETE")
    except SystemExit:
        pass


def cmd_verify(package: str, expected_code: int) -> None:
    edit = _json_req(f"{API_BASE}/{package}/edits", method="POST", payload={})
    edit_id = edit["id"]
    print(f"Authenticated and opened Google Play edit for {package} (editId={edit_id}).")
    try:
        codes = _collect_existing_codes(package, edit_id)
        print(f"Existing versionCodes on Google Play: {sorted(codes)}")
        if expected_code in codes:
            raise SystemExit(f"ERROR: versionCode {expected_code} is ALREADY used on Google Play!")
        print(f"OK: versionCode {expected_code} is available for {package}.")
    finally:
        _delete_edit(package, edit_id)


def cmd_publish(package: str, expected_code: int, version_name: str, aab_path: str, notes: str, track: str = "production") -> None:
    aab = Path(aab_path)
    if not aab.is_file() or aab.stat().st_size == 0:
        raise SystemExit(f"ERROR: AAB file not found or empty: {aab_path}")

    edit = _json_req(f"{API_BASE}/{package}/edits", method="POST", payload={})
    edit_id = edit["id"]
    print(f"Opened publish edit for {package} (editId={edit_id}).")
    committed = False
    try:
        codes = _collect_existing_codes(package, edit_id)
        if expected_code in codes:
            raise SystemExit(f"ERROR: versionCode {expected_code} is ALREADY used on Google Play!")

        print(f"Uploading {aab.name} ({aab.stat().st_size} bytes)...")
        bundle = _req(
            f"{UPLOAD_BASE}/{package}/edits/{edit_id}/bundles?uploadType=media",
            method="POST",
            body=aab.read_bytes(),
            content_type="application/octet-stream",
        )
        uploaded_code = int(bundle.get("versionCode", -1))
        if uploaded_code != expected_code:
            raise SystemExit(f"ERROR: Uploaded AAB versionCode {uploaded_code} != expected {expected_code}")
        print(f"Uploaded bundle verified: versionCode={uploaded_code}, sha256={bundle.get('sha256', 'n/a')}")

        release_payload = {
            "track": track,
            "releases": [
                {
                    "name": f"{version_name} ({expected_code})",
                    "versionCodes": [str(expected_code)],
                    "status": "completed",
                    "releaseNotes": [
                        {
                            "language": "en-US",
                            "text": (notes.strip() or f"SalesPunch360 {version_name} release update.")[:500],
                        }
                    ],
                }
            ],
        }
        updated = _json_req(
            f"{API_BASE}/{package}/edits/{edit_id}/tracks/{track}",
            method="PUT",
            payload=release_payload,
        )
        print(f"Updated track '{track}': {json.dumps(updated)}")

        commit = _json_req(f"{API_BASE}/{package}/edits/{edit_id}:commit", method="POST", payload={})
        committed = True
        print(f"COMMITTED Google Play edit: {json.dumps(commit)}")
        summary = {
            "package": package,
            "track": track,
            "versionName": version_name,
            "versionCode": expected_code,
            "editId": commit.get("id", edit_id),
            "bundleSha256": bundle.get("sha256"),
            "status": "submitted_for_review",
        }
        print(f"PUBLISH_SUMMARY={json.dumps(summary)}")
    finally:
        if not committed:
            _delete_edit(package, edit_id)


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: google-play-publisher.py <verify|publish>")
    mode = sys.argv[1]
    package = os.environ.get("PLAY_PACKAGE_NAME", "com.salespunch360.mobile").strip()
    expected_code = int(os.environ["EXPECTED_VERSION_CODE"])
    if mode == "verify":
        cmd_verify(package, expected_code)
    elif mode == "publish":
        version_name = os.environ["EXPECTED_VERSION_NAME"].strip()
        aab_path = os.environ.get("PLAY_AAB_PATH", "SalesPunch360-play-release.aab")
        notes = os.environ.get("PLAY_RELEASE_NOTES", "")
        track = os.environ.get("PLAY_TRACK", "production").strip() or "production"
        cmd_publish(package, expected_code, version_name, aab_path, notes, track)
    else:
        raise SystemExit(f"Unknown mode: {mode}")


if __name__ == "__main__":
    main()
