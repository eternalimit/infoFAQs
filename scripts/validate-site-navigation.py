#!/usr/bin/env python3
"""Reconcile the public business directory and human/machine sitemap views."""
import json
import hashlib
import re
import sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
import xml.etree.ElementTree as ET

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
site = "https://infofaqs.com/"
ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
zone = ["yci/company/", "games/your-shop/", "games/your-factory/",
        "yci/console/", "yci/customer/"]
expected = [urljoin(site, path) for path in zone]

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links = []
        self.cards = []
        self.canonicals = []
        self.noindex = False
        self.feed(path.read_text(encoding="utf-8"))
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "a" and d.get("href"):
            self.links.append(urljoin(site, d["href"]))
            if "card" in d.get("class", "").split():
                self.cards.append(urljoin(site, d["href"]))
        if tag == "link" and "canonical" in d.get("rel", "").lower().split():
            self.canonicals.append(d.get("href"))
        if tag == "meta" and d.get("name", "").lower() in ("robots", "googlebot"):
            self.noindex |= "noindex" in d.get("content", "").lower()

def once(seq, member, label):
    assert seq.count(member) == 1, f"{label}: missing or duplicate {member}"

home = Page(root / "index.html")
index = Page(root / "site-index.html")
human = Page(root / "sitemap_index.html")
records = json.loads((root / "site-index.json").read_text(encoding="utf-8"))["pages"]
directory = [entry["url"] for entry in records]
sitemap = ET.parse(root / "sitemap.xml").getroot()
assert sitemap.tag == "{"+ns["s"]+"}urlset", "Invalid child sitemap root"
urls = [e.text for e in sitemap.findall("s:url/s:loc", ns)]
assert len(urls) == len(set(urls)), "Duplicate canonical sitemap URLs"
assert len(directory) == len(set(directory)), "Duplicate directory URLs"
assert set(directory) <= set(urls), "Directory lists URL not in sitemap"
for link in directory:
    once(index.cards, link, "HTML directory cards")
for url in expected:
    for links, label in [(home.links, "homepage"), (index.links, "HTML directory"),
                         (directory, "JSON directory"), (urls, "XML sitemap"),
                         (human.links, "HTML sitemap")]:
        once(links, url, label)
    path = root / urlsplit(url).path.lstrip("/") / "index.html"
    page = Page(path)
    assert page.canonicals == [url] and not page.noindex, f"Noncanonical business URL {url}"
assert [url for url in home.links if url in expected] == expected, "YOUR.COMPANY must lead YOUR.ZONE"
assert [url for url in directory if url in expected] == expected, "Business directory order differs"
lab = urljoin(site, "games/your-engine-lab/")
for links, label in [(home.links, "homepage"), (index.links, "HTML directory"),
                     (directory, "JSON directory"), (urls, "XML sitemap"),
                     (human.links, "HTML sitemap")]:
    once(links, lab, label)
lab_page = Page(root / "games" / "your-engine-lab" / "index.html")
assert lab_page.canonicals == [lab] and not lab_page.noindex, "Noncanonical Engine Lab URL"
multi = urljoin(site, "games/rushshot-multi/")
for links, label in [(home.links, "homepage"), (index.links, "HTML directory"),
                     (directory, "JSON directory"), (urls, "XML sitemap"),
                     (human.links, "HTML sitemap")]:
    once(links, multi, label)
multi_page = Page(root / "games" / "rushshot-multi" / "index.html")
assert multi_page.canonicals == [multi] and not multi_page.noindex, "Noncanonical Rushshot Multi URL"
print("PASS: Rushshot Multi listed once across all five navigation surfaces and indexable")
human_url = urljoin(site, "sitemap_index.html")
assert human.canonicals == [human_url] and not human.noindex
once(home.links, human_url, "homepage sitemap")
once(home.links, urljoin(site, "site-index.html"), "homepage directory")
for url in set(urls) - {human_url}:
    assert url in human.links, f"HTML sitemap missing {url}"
children = ET.parse(root / "sitemap_index.xml").getroot()
assert children.tag == "{"+ns["s"]+"}sitemapindex", "Invalid sitemap index root"
assert [e.text for e in children.findall("s:sitemap/s:loc", ns)] == [urljoin(site, "sitemap.xml")]
for name in ["sitemap.xml", "sitemap_index.xml"]:
    once(human.links, urljoin(site, name), "machine-readable sitemap links")
    for robots_name in ["robots.txt", "robot.txt"]:
        rules = (root / robots_name).read_text(encoding="utf-8").splitlines()
        once(rules, "Sitemap: " + urljoin(site, name), robots_name)
assert "Sitemap: "+site+"sitemap.xml" in (root/"robots.txt").read_text()
assert site+"marketplace.html" not in urls and site+"gateway/genesis/" not in urls
source_root = Path(__file__).resolve().parent.parent
fixture_dir = source_root / "scripts" / "fixtures"
source = (root / "index.html").read_bytes()
origin = (fixture_dir / "index.origin.html").read_bytes()
edge = (fixture_dir / "index.cloudflare.html").read_bytes()
manifest = json.loads((fixture_dir / "homepage-provenance.json").read_text(encoding="utf-8"))
assert source == origin, "Homepage candidate differs from origin fixture"
pattern = rb'<!--email_off-->(<a href="mailto:[^"\r\n]*">[^<]*</a>)<!--/email_off-->'
transformed, count = re.subn(pattern, lambda m: m.group(1), source)
assert count == 5 and transformed == edge, "Reviewed homepage transformation failed"
for key, payload in (("origin", origin), ("edge", edge)):
    assert hashlib.sha256(payload).hexdigest() == manifest[key]["sha256"], f"Invalid {key} fixture digest"
print("PASS: exact origin and five-marker transformed homepage candidate")
print("PASS: five YOUR.ZONE links in homepage, HTML/JSON directory, HTML sitemap and XML sitemap; canonical URLs; sitemap index and crawler discovery")
