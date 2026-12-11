#!/usr/bin/env python3
"""Regression: public error page must not contradict existing Shopify-only policy."""
import sys
from pathlib import Path
from html.parser import HTMLParser

class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.text=[]; self.links=[]; self.robots=[]; self.forms=0
    def handle_data(self, data): self.text.append(data)
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='a': self.links.append(a.get('href',''))
        if tag=='meta' and a.get('name','').lower()=='robots': self.robots.append(a.get('content',''))
        if tag=='form': self.forms+=1

def main(path):
    page=Page(); page.feed(Path(path).read_text(encoding='utf-8')); text=' '.join(page.text).lower()
    checks={
        'page identifies missing resource': 'page not found.' in text,
        'no false open-shop statement': 'the shop is open' not in text,
        'no order inquiry solicitation': 'send an order inquiry' not in text,
        'under-construction status retained': 'under construction' in text,
        'no direct orders or payment capture': 'does not accept orders or collect payment details' in text and page.forms==0 and not any(x.startswith('mailto:') for x in page.links),
        'Shopify-only commerce': 'exclusively through the official yci shopify storefront' in text,
        'home navigation retained': 'https://infofaqs.com/' in page.links,
        'noindex/nofollow retained': any({'noindex','nofollow'} <= {x.strip() for x in r.lower().split(',')} for r in page.robots),
        'private originals and archive notice retained': 'private originals and archive files are excluded' in text,
        'rights notice retained': '© 2026 richard stein. all rights reserved.' in text,
    }
    for name, ok in checks.items(): print(f'{"PASS" if ok else "FAIL"}: {name}')
    print(f'{sum(checks.values())}/{len(checks)} checks passed')
    return 0 if all(checks.values()) else 1

if __name__=='__main__': raise SystemExit(main(sys.argv[1] if len(sys.argv)>1 else '404.html'))
