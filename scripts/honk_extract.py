# Re-run after every HonkArcade update (scripts/sync-games.sh does it): pull game landing page content from ~/Desktop/HonkArcade into src/data/games.json
import re, json, pathlib, html
SRC = pathlib.Path.home() / "Desktop/HonkArcade"
home = (SRC / "index.html").read_text()
order, cards = [], {}
for m in re.finditer(r'<a class="gcard" href="/games/([a-z-]+)/" data-tags="([^"]+)" style="--c:(#[0-9a-f]+)">(.*?)</a>', home, re.S):
    slug, tags, color, body = m.groups()
    order.append(slug)
    badge = re.search(r'class="badge(?: \w+)?">([^<]+)<', body)
    cards[slug] = dict(slug=slug, filters=tags.split(), color=color,
        card=re.search(r'src="/assets/img/([^"]+)"', body).group(1),
        blurb=html.unescape(re.search(r'<p>(.*?)</p>', body).group(1)),
        tags=[html.unescape(t) for t in re.findall(r'<span>([^<]+)</span>', re.search(r'class="tags">(.*?)</div>', body).group(1))],
        badge=html.unescape(badge.group(1)) if badge else None)
feat = {}
for m in re.finditer(r'<a class="feat[^"]*" href="/games/([a-z-]+)/" data-badge="([^"]+)" data-title="[^"]*" data-line="([^"]+)"', home):
    feat[m.group(1)] = dict(featBadge=html.unescape(m.group(2)), featLine=html.unescape(m.group(3)))

def fix(h):
    h = h.replace('/assets/img/', '/games/img/')
    h = re.sub(r'href="/games/([a-z-]+)/"', r'href="/games/\1"', h)
    h = re.sub(r'\s+', ' ', h).strip()
    return h

games = []
for slug in order:
    p = (SRC / "games" / slug / "index.html").read_text()
    g = dict(cards[slug]); g.update(feat.get(slug, {}))
    g["title"] = html.unescape(re.search(r'<h1>(.*?)</h1>', p).group(1))
    g["metaTitle"] = html.unescape(re.search(r'<title>(.*?)</title>', p).group(1))
    g["description"] = html.unescape(re.search(r'name="description" content="([^"]+)"', p).group(1))
    g["tagline"] = html.unescape(re.search(r'<p style="margin:0 0 18px">(.*?)</p>', p).group(1))
    g["hero"] = re.search(r"background-image:url\('/assets/img/([^']+)'\)", p).group(1)
    g["og"] = re.search(r'og:image" content="https://honkarcade.com/assets/img/([^"]+)"', p).group(1)
    g["bar"] = html.unescape(re.search(r'<div class="bar">\s*<span>(.*?)</span>', p).group(1))
    art = re.search(r'<article>(.*?)</article>', p, re.S).group(1)
    secs = []
    for part in re.split(r'(?=<h2>)', art):
        hm = re.match(r'\s*<h2>(.*?)</h2>(.*)', part, re.S)
        if hm: secs.append(dict(heading=html.unescape(hm.group(1)), html=fix(hm.group(2))))
    g["sections"] = secs
    info = re.search(r'<h3>Game info</h3>\s*<ul>(.*?)</ul>', p, re.S).group(1)
    g["info"] = [html.unescape(re.sub(r'<[^>]+>', '', x)).strip() for x in re.findall(r'<li>(.*?)</li>', info, re.S)]
    faq = re.search(r'"@type": ?"FAQPage", ?"mainEntity": ?(\[.*?\])\}', p, re.S)
    games.append(g)
out = pathlib.Path.home() / "Desktop/portfolio/src/data/games.json"
out.write_text(json.dumps(games, indent=1, ensure_ascii=False))
print(len(games), [ (g["slug"], len(g["sections"]), [s["heading"] for s in g["sections"]]) for g in games])
