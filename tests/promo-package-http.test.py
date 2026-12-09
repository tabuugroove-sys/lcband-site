"""Exercise the real download endpoint with tiny local media, never production ZIPs."""
import io
import json
import pathlib
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
import zlib


ROOT = pathlib.Path(__file__).resolve().parents[1]


def request(origin, query="", method="GET", headers=None):
    req = urllib.request.Request(origin + "/promo-package.php" + query, method=method, headers=headers or {})
    try:
        response = urllib.request.urlopen(req, timeout=5)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        return response.status, response.headers, response.read()


with tempfile.TemporaryDirectory(prefix="lcb-promo-http-") as directory:
    public = pathlib.Path(directory)
    (public / "lib").mkdir()
    (public / "assets/video/mp4").mkdir(parents=True)
    shutil.copy2(ROOT / "src/promo-package.php", public)
    shutil.copy2(ROOT / "src/lib/promo-zip.php", public / "lib")
    entries = []
    payloads = [b"original 4K fixture", b"full HD", b"HD"]
    for index, payload in enumerate(payloads):
        relative = f"assets/video/mp4/test-{index}.mp4"
        (public / relative).write_bytes(payload)
        entries.append({"name": "video.mp4", "path": relative, "bytes": len(payload), "crc32": f"{zlib.crc32(payload):08x}"})
    catalogue = {
        "archiveName": "LCBAND-promo-4K-original.zip", "timestamp": 1791979200, "files": [entries[0]],
        "variants": {
            "1080": {"archiveName": "LCBAND-promo-1080p.zip", "files": [entries[1]]},
            "720": {"archiveName": "LCBAND-promo-720p.zip", "files": [entries[2]]},
        },
    }
    catalogue_file = public / "promo-package.json"
    catalogue_file.write_text(json.dumps(catalogue))
    international = json.loads(json.dumps(catalogue))
    international["archiveName"] = "LCBAND-promo-international-4K.zip"
    for quality, variant in international["variants"].items():
        variant["archiveName"] = f"LCBAND-promo-international-{quality}p.zip"
    international_payloads = {
        "assets/hero/hero-red.jpg": ("Photos/Red-stage-outfits.jpg", b"reviewed band photo"),
        "assets/costumes/blue.jpg": ("Photos/Blue-live-performance.jpg", b"reviewed stage photo"),
        "assets/riders/rider-international-7pc-en.pdf": ("Documents/Technical-rider-English.pdf", b"English technical rider"),
    }
    international_entries = []
    for relative, (name, payload) in international_payloads.items():
        target = public / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(payload)
        international_entries.append({"name": name, "path": relative, "bytes": len(payload), "crc32": f"{zlib.crc32(payload):08x}"})
    for variant in [international, *international["variants"].values()]:
        variant["files"][0]["name"] = "Videos/English-performance.mp4"
        variant["files"] += international_entries
    international_file = public / "promo-package-international.json"
    international_file.write_text(json.dumps(international))
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    process = subprocess.Popen(["php", "-S", f"127.0.0.1:{port}", "-t", directory], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    origin = f"http://127.0.0.1:{port}"
    try:
        for attempt in range(50):
            try:
                request(origin, method="HEAD")
                break
            except urllib.error.URLError:
                time.sleep(0.05)
        etags = []
        for index, query in enumerate(["", "?quality=1080", "?quality=720"]):
            status, headers, body = request(origin, query)
            assert status == 200
            assert int(headers["Content-Length"]) == len(body)
            with zipfile.ZipFile(io.BytesIO(body)) as archive:
                assert archive.testzip() is None
                assert archive.read("video.mp4") == payloads[index]
            etags.append(headers["ETag"])
            status, head_headers, head_body = request(origin, query, method="HEAD")
            assert status == 200 and not head_body
            assert head_headers["Content-Length"] == headers["Content-Length"]
            for value, expected in [("bytes=0-3", body[:4]), ("bytes=-22", body[-22:])]:
                status, partial_headers, partial = request(origin, query, headers={"Range": value})
                assert status == 206 and partial == expected
                assert partial_headers["Content-Range"].endswith("/" + str(len(body)))
            assert request(origin, query, headers={"If-None-Match": headers["ETag"]})[0] == 304
            assert request(origin, query, headers={"Range": "bytes=999999-"})[0] == 416
        assert len(set(etags)) == 3
        for language in ["en", "ar", "pt-BR"]:
            for index, quality in enumerate(["", "&quality=1080", "&quality=720"]):
                query = f"?lang={language}{quality}"
                status, headers, body = request(origin, query)
                assert status == 200 and "international" in headers["Content-Disposition"]
                assert headers["ETag"] not in etags, "Foreign request reused the Russian catalogue"
                with zipfile.ZipFile(io.BytesIO(body)) as archive:
                    assert archive.testzip() is None
                    assert archive.read("Videos/English-performance.mp4") == payloads[index]
                    assert set(archive.namelist()) == {"Videos/English-performance.mp4", *[name for name, _ in international_payloads.values()]}
                    for name, payload in international_payloads.values():
                        assert archive.read(name) == payload
                status, head_headers, head_body = request(origin, query, method="HEAD")
                assert status == 200 and not head_body and int(head_headers["Content-Length"]) == len(body)
                assert request(origin, query, headers={"Range": "bytes=-22"})[2] == body[-22:]
        # ?artist=<slug>: one vocalist's page archive, with its own Russian and international catalogue.
        artist_payloads = {"ru": b"vocalist clip, Russian page", "en": b"vocalist clip, international page"}
        for audience, payload in artist_payloads.items():
            relative = f"assets/video/mp4/artist-{audience}.mp4"
            (public / relative).write_bytes(payload)
            suffix = "" if audience == "ru" else "-international"
            (public / f"promo-package-artist-teddy{suffix}.json").write_text(json.dumps({
                "archiveName": "LCBAND-promo-Teddy-1080p.zip", "timestamp": 1791979200,
                "files": [{"name": "Videos/01-clip-1080p.mp4", "path": relative, "bytes": len(payload), "crc32": f"{zlib.crc32(payload):08x}"}],
                "variants": {"720": {"archiveName": "LCBAND-promo-Teddy-720p.zip", "files": [{"name": "Videos/01-clip-720p.mp4", "path": relative, "bytes": len(payload), "crc32": f"{zlib.crc32(payload):08x}"}]}},
            }))
        for query, audience, name in [("?artist=teddy", "ru", "Videos/01-clip-1080p.mp4"), ("?artist=teddy&lang=en", "en", "Videos/01-clip-1080p.mp4"), ("?artist=teddy&lang=en&quality=720", "en", "Videos/01-clip-720p.mp4")]:
            status, headers, body = request(origin, query)
            assert status == 200 and "LCBAND-promo-Teddy-" in headers["Content-Disposition"], query
            assert headers["ETag"] not in etags, "Vocalist request reused the band catalogue"
            with zipfile.ZipFile(io.BytesIO(body)) as archive:
                assert archive.testzip() is None
                assert archive.namelist() == [name]
                assert archive.read(name) == artist_payloads[audience]
        for query in ["?artist=nobody", "?artist=../promo-package", "?artist[]=teddy", "?artist=", "?artist=Teddy"]:
            assert request(origin, query)[0] == 400, query
        # Missing or unsafe international files must not silently fall back to Russian.
        international_file.unlink()
        assert request(origin, "?lang=en")[0] == 503
        assert request(origin)[0] == 200
        international_file.write_text(json.dumps(international))
        unsafe = json.loads(json.dumps(international))
        unsafe["files"][0]["path"] = "assets/riders/private.pdf"
        international_file.write_text(json.dumps(unsafe))
        assert request(origin, "?lang=en")[0] == 503
        international_file.write_text(json.dumps(international))
        assert request(origin, "?quality=720", headers={"Range": "bytes=0-3", "If-Range": etags[0]})[0] == 200
        for query in ["?quality=2160", "?quality=4k", "?quality=", "?quality[]=720", "?quality=../720"]:
            assert request(origin, query)[0] == 400, query
        assert request(origin, "?quality=bad&lang=en")[2] == b"Unknown archive quality."
        assert request(origin, method="POST")[0] == 405
        del catalogue["variants"]["720"]
        catalogue_file.write_text(json.dumps(catalogue))
        assert request(origin, "?quality=720")[0] == 503
        assert request(origin)[0] == 200
        print(json.dumps({"ok": True, "variants": 3, "internationalLanguages": 3, "verified": ["ZIP CRC and payload", "Content-Length", "HEAD", "Range", "ETag isolation", "invalid quality 400", "missing quality 503", "international catalogue selection", "English archive filenames", "reviewed static directories", "no Russian fallback"]}))
    finally:
        process.terminate()
        process.wait(timeout=5)
