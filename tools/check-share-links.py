"""Check public share URLs, Open Graph JPEGs and player sources after deployment."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
from urllib.parse import urlencode
from urllib.request import Request, urlopen

origin = "https://luxuryband.ru"
cards = json.loads(Path("src/embed/cards.json").read_text())


class Card(HTMLParser):
    def __init__(self):
        super().__init__()
        self.metadata = {}
        self.body = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and "property" in attrs:
            self.metadata[attrs["property"]] = attrs.get("content")
        if tag == "body":
            self.body = attrs


def check(code, lang="ru", legacy=False):
    clip = cards[code]
    canonical = origin + "/s/" + code + ("?lang=" + lang if lang != "ru" else "")
    target = origin + "/embed/?" + urlencode({"src": clip["src"]}) if legacy else canonical
    headers = {"User-Agent": "WhatsApp/2.24.18.80", "Accept": "text/html"}
    with urlopen(Request(target, headers=headers), timeout=20) as response:
        assert response.status == 200
        page = Card()
        page.feed(response.read().decode("utf-8"))
    poster = clip.get("posterEn", clip["poster"]) if lang != "ru" else clip["poster"]
    expected = {"og:title": clip["titleEn" if lang != "ru" else "title"], "og:url": canonical, "og:image": origin + poster}
    for key, value in expected.items():
        assert page.metadata.get(key) == value, (target, key, page.metadata.get(key), value)
    assert page.body.get("data-clip-src") == clip["src"], target
    with urlopen(Request(origin + poster, headers={**headers, "Accept":"image/jpeg", "Range":"bytes=0-15"}), timeout=20) as image:
        assert image.status in (200, 206) and image.headers.get_content_type() == "image/jpeg" and image.read(3) == b"\xff\xd8\xff", poster


if __name__ == "__main__":
    teddy = "bqzpf7"
    other = next(code for code, clip in cards.items() if clip["slug"] == "teddy-macarena")
    selected = list(cards) if "--all" in sys.argv else [teddy, other]
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(check, selected))
    check(other, "en")
    check(teddy, legacy=True)
    print(f"OK: {len(selected)} public share links, matching video sources and JPEGs; English and legacy URLs.")
