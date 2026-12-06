# ---------------- publications (from publications/papers.md) ----------------
_pp = os.path.join(ROOT, "publications", "papers.md")
P = []
for _t, _m, _ in entries(read(_pp)):
    try:
        _y = int(re.search(r"\d{4}", _m.get("year", "")).group(0))
    except Exception:
        warn(_pp, f'"{_t}" has no year: add a line like  year: 2026'); continue
    if not _m.get("doi") and not _m.get("arxiv"):
        warn(_pp, f'"{_t}" has no doi or arxiv number, so it has no link.')
    P.append((_y, _t, _m.get("authors", ""), _m.get("journal", ""), _m.get("volume", ""),
              _m.get("doi", "").replace("https://doi.org/", "").strip(), _m.get("arxiv", "").replace("https://arxiv.org/abs/", "").strip(),
              _m.get("selected", "").lower() in ("yes", "y", "true", "1")))
# newest first (stable within a year: the order in the file)
P.sort(key=lambda p: -p[0])

# catalogue numbers, oldest paper = nm.001 (record-label style)
_order = sorted(range(len(P)), key=lambda i: (P[i][0], -i))
CAT = {P[i][1]: n + 1 for n, i in enumerate(_order)}

def _paper_url(doi, arx):
    return f"https://doi.org/{doi}" if doi else (f"https://arxiv.org/abs/{arx}" if arx else "#")

def pub_li(p, show_year=False):
    year, title, authors, journal, vol, doi, arx, _ = p
    venue = "arXiv preprint" if journal.lower() == "arxiv" else journal
    vol_html = (esc(vol) if vol.startswith(",") else f" {esc(vol)}") if vol else ""
    yr = f" ({year})" if show_year else ""
    links = []
    if doi: links.append(f'<a href="https://doi.org/{esc(doi)}">Journal</a>')
    if arx: links.append(f'<a href="https://arxiv.org/abs/{esc(arx)}">arXiv</a>')
    return f'''        <li>
          <span class="cat">nm.{CAT[title]:03d}</span>
          <a class="title" href="{esc(_paper_url(doi, arx))}">{esc(title)}</a>
          <p class="authors">{esc(authors)}</p>
          <p class="meta"><span class="journal">{esc(venue)}</span>{vol_html}{yr}</p>
          <p class="rel-links">{"&ensp; ".join(links)}</p>
        </li>'''

def papers_for(paper_name):
    """Papers whose author list contains one of the given names (separated by ;)."""
    names = [n.strip() for n in (paper_name or "").split(";") if n.strip()]
    return [p for p in P if any(re.search(r"(^|, |including )" + re.escape(n) + r"(,|$)", p[2]) for n in names)]
