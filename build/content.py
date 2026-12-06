# Reading the content files: details between --- lines, "## " blocks, and a small Markdown.
# Lenient on purpose: a mistake in one person's file gives a warning, never a broken site.
import os, re, html, shutil, unicodedata

WARNINGS = []
def warn(path, msg):
    WARNINGS.append((path, msg))
    rel = os.path.relpath(path, ROOT) if os.path.isabs(path) else path
    print(f"::warning file={rel}::{msg}")      # shows up on the GitHub Actions run

def read(path):
    with open(path, encoding="utf-8-sig", errors="replace") as f:
        return f.read().replace("\r\n", "\n").replace("\r", "\n")

def strip_comments(s):
    return re.sub(r"<!--.*?-->", "", s, flags=re.S)

def unquote(v):
    v = v.strip()
    return v[1:-1].strip() if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'" else v

def kv_lines(text):
    """'key: value' lines into a dict (keys lower case, first colon splits)."""
    meta = {}
    for line in text.split("\n"):
        if ":" in line and not line.lstrip().startswith("#"):
            k, v = line.split(":", 1)
            k = k.strip().lower().replace(" ", "_")
            if k and re.fullmatch(r"[a-z_]+", k): meta[k] = unquote(v)
    return meta

def front_matter(src):
    """(details, body) from a file with details between --- lines at the top."""
    src = src.lstrip("﻿")
    m = re.match(r"^\s*---\s*\n(.*?)\n---\s*(\n|$)", src, re.S)
    if not m: return {}, strip_comments(src)
    return kv_lines(m.group(1)), strip_comments(src[m.end():])

def entries(src):
    """Blocks that start with '## Title', followed by key: value lines (and optional text)."""
    out = []
    for chunk in re.split(r"^##[ \t]+", strip_comments(src), flags=re.M)[1:]:
        lines = chunk.split("\n"); title = lines[0].strip()
        meta, body = {}, []
        for line in lines[1:]:
            m = re.match(r"^\s*([A-Za-z_ ]+?)\s*:\s*(.*)$", line)
            if m and not body and re.fullmatch(r"[a-z_ ]+", m.group(1).lower()): meta[m.group(1).lower().replace(" ", "_")] = unquote(m.group(2))
            elif line.strip() or body: body.append(line)
        if title: out.append((title, meta, "\n".join(body).strip()))
    return out

def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "item"

def esc(s):
    return html.escape(str(s), quote=True)

def url_for(u, base):
    return u if re.match(r"^(https?:|mailto:|/|#|\.\./)", u) else base + u

def inline(t, base=""):
    t = esc(t)
    t = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)", lambda m: f'<img src="{url_for(m.group(2), base)}" alt="{m.group(1)}">', t)
    t = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", lambda m: f'<a href="{url_for(m.group(2), base)}">{m.group(1)}</a>', t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(^|[^*\w])\*([^*\n]+)\*", r"\1<em>\2</em>", t)
    return t

def blocks(src, base=""):
    """Paragraphs, ## headings, - bullet lists, picture lines (several in a row make a gallery), raw embed code."""
    out, para, lst, gal, raw = [], [], [], [], []
    def flush():
        nonlocal para, lst, gal, raw
        if para: out.append("<p>" + inline(" ".join(para), base) + "</p>"); para = []
        if lst: out.append("<ul>" + "".join(f"<li>{inline(x, base)}</li>" for x in lst) + "</ul>"); lst = []
        if gal:
            figs = "".join(f'<figure><img src="{esc(url_for(u, base))}" alt="{esc(c)}" loading="lazy">' + (f"<figcaption>{inline(c, base)}</figcaption>" if c else "") + "</figure>" for c, u in gal)
            out.append(f'<div class="gallery">{figs}</div>'); gal = []
        if raw: out.append("\n".join(raw)); raw = []
    for line in src.split("\n"):
        t = line.strip()
        if not t: flush(); continue
        if raw or re.match(r"^<(iframe|div|figure|video|audio|blockquote|p|img|a)\b", t, re.I): raw.append(line); continue
        m = re.match(r"^(#{1,3})\s+(.*)$", t)
        if m: flush(); out.append(f"<h2>{inline(m.group(2), base)}</h2>" if len(m.group(1)) < 3 else f"<h3>{inline(m.group(2), base)}</h3>"); continue
        m = re.match(r"^!\[([^\]]*)\]\(([^)\s]+)\)$", t)
        if m:
            if para or lst: flush()
            gal.append((m.group(1), m.group(2))); continue
        m = re.match(r"^[-*]\s+(.*)$", t)
        if m:
            if para or gal: flush()
            lst.append(m.group(1)); continue
        if gal or lst: flush()
        para.append(t)
    flush()
    return "\n".join(out)

# ---- files: copy uploads into the site, shrinking big pictures ----------------------------------
try:
    from PIL import Image, ImageOps
except Exception:
    Image = None
IMG = {".jpg", ".jpeg", ".png", ".webp", ".gif"}

def publish_file(src, dst, max_px=1600, square=None):
    """Copy src to dst. Pictures are turned upright and shrunk to max_px (or cropped to a square)."""
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    ext = os.path.splitext(src)[1].lower()
    if ext in (".heic", ".heif"):
        warn(src, "HEIC photos can't be shown on websites. Please upload a JPG or PNG instead.")
        return False
    if Image is None or ext not in IMG or ext == ".gif":
        shutil.copyfile(src, dst); return True
    try:
        im = ImageOps.exif_transpose(Image.open(src))
        if square:
            im = ImageOps.fit(im.convert("RGB"), (square, square), Image.LANCZOS, centering=(.5, .38))
        elif max(im.size) > max_px:
            im.thumbnail((max_px, max_px), Image.LANCZOS)
        if ext in (".jpg", ".jpeg") or square:
            im.convert("RGB").save(dst, quality=86, optimize=True, progressive=True)
        else:
            im.save(dst, optimize=True)
    except Exception as e:
        warn(src, f"Couldn't read this picture ({e.__class__.__name__}); copied it as it is.")
        shutil.copyfile(src, dst)
    return True

def nice_date(d):
    MONTHS = "January February March April May June July August September October November December".split()
    m = re.fullmatch(r"(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?", d.strip())
    if not m: return d.strip()
    y, mo, da = m.groups()
    if mo and 1 <= int(mo) <= 12:
        return (f"{int(da)} " if da else "") + f"{MONTHS[int(mo) - 1]} {y}"
    return y
