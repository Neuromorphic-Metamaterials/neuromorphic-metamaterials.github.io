# ---------------- news (one file per post in news/) ----------------
# Files starting with _ (the template) and README.md are ignored; so is any post with  draft: yes
import urllib.parse as _up
_nd = os.path.join(ROOT, "news")
POSTS = []
for f in sorted(os.listdir(_nd)):
    p = os.path.join(_nd, f)
    if not f.lower().endswith(".md") or f.startswith(("_", ".")) or f.lower() == "readme.md" or not os.path.isfile(p): continue
    meta, body = front_matter(read(p))
    if meta.get("draft", "").lower() in ("yes", "y", "true", "1"): continue
    title = meta.get("title", "")
    if not title:
        title = os.path.splitext(f)[0]; warn(p, "No title: add a line like  title: Our paper is out")
    date = meta.get("date", "") or (re.match(r"\d{4}(-\d{2}(-\d{2})?)?", f).group(0) if re.match(r"\d{4}", f) else "")
    if not date: warn(p, "No date: add a line like  date: 2027-01-31  so the post is put in the right order")
    POSTS.append(dict(file=f, id=slugify(os.path.splitext(f)[0]), title=title, date=date, author=meta.get("author", ""), body=body))
# newest first; within the same date, by file name
POSTS.sort(key=lambda q: (q["date"], q["file"]), reverse=True)
if os.path.isdir(os.path.join(_nd, "images")):
    for f in os.listdir(os.path.join(_nd, "images")):
        if not f.startswith(".") and f.lower() != "readme.md": publish_file(os.path.join(_nd, "images", f), os.path.join(OUT, "news", "images", f))

RULES = ['checker', 'kan', 'voronoi', 'chevron', 'asi', 'iv', 'graph']   # dividers between posts, in turn

def post_html(q):
    line = " / ".join(x for x in (nice_date(q["date"]) if q["date"] else "", esc(q["author"])) if x)
    d = f'<p class="post-date">{line}</p>' if line else ""
    return (f'<article class="post cream-card" id="{esc(q["id"])}"><span class="q q-open" aria-hidden="true">&ldquo;</span>{d}'
            f'<h2 class="post-title">{inline(q["title"])}</h2><div class="post-body">{blocks(q["body"], "news/")}</div>'
            f'<span class="q q-close" aria-hidden="true">&rdquo;</span></article>')

col = []
for i, q in enumerate(POSTS):
    if i: col.append(f'<div class="rule rule-{RULES[(i - 1) % len(RULES)]}" aria-hidden="true"></div>')
    col.append(post_html(q))

_tmpl = read(os.path.join(_nd, "_template.md")) if os.path.isfile(os.path.join(_nd, "_template.md")) else "---\ntitle: \ndate: \n---\n"
NEW_POST = (f"https://github.com/{REPO}/new/{BRANCH}/news?filename=" + _up.quote(time.strftime("%Y-%m-%d") + "-short-title.md")
            + "&value=" + _up.quote(_tmpl.replace("2027-01-31", time.strftime("%Y-%m-%d"))))

write("news.html", head("News | Neuromorphic Metamaterials", "News from the Neuromorphic Metamaterials group, Imperial College London.")
 + header("news.html")
 + field("band", "news")
 + f'''
<section class="topo topo-news" data-line="#e8e4d8" data-lw="3">
  <div class="news-col" id="news-col">
{chr(10).join(col)}
  </div>
</section>
<p class="block back news-edit"><a class="edit-link" href="{NEW_POST}">add a post</a></p>
''' + foot("", f'<script src="assets/topo/field.js?v={V}"></script>\n<script src="js/topo.js?v={V}"></script>\n'))

# ---- news/feed.xml: an Atom feed of the latest posts (feed readers; an auto-poster can watch it) ----
def _iso(d):
    m = re.fullmatch(r"(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?", d or "")
    if not m: return time.strftime("%Y-%m-%dT00:00:00Z")
    y, mo, da = m.groups(); return f"{y}-{int(mo or 1):02d}-{int(da or 1):02d}T00:00:00Z"
_items = []
for q in POSTS[:30]:
    url = f"{SITE}news.html#{q['id']}"
    text = re.sub(r"<[^>]+>", "", blocks(q["body"], SITE + "news/"))
    _items.append(f"""  <entry>
    <title>{esc(re.sub(r"<[^>]+>", "", inline(q["title"])))}</title>
    <link href="{url}"/>
    <id>{url}</id>
    <updated>{_iso(q["date"])}</updated>
    {f"<author><name>{esc(q['author'])}</name></author>" if q["author"] else ""}
    <summary>{esc(" ".join(text.split())[:400])}</summary>
  </entry>""")
write("news/feed.xml", f"""<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Neuromorphic Metamaterials: news</title>
  <link href="{SITE}news.html"/>
  <link rel="self" href="{SITE}news/feed.xml"/>
  <id>{SITE}news.html</id>
  <updated>{_iso(POSTS[0]["date"]) if POSTS else time.strftime("%Y-%m-%dT00:00:00Z")}</updated>
{chr(10).join(_items)}
</feed>
""")
