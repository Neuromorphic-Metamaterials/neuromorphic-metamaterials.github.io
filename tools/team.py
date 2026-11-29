# ---------------- team ----------------
import json, os as _os
# (slug, name, role group, topics, paper_name)
TEAM = [
 ("jack-gartside", "Jack C. Gartside", "lead", "Neuromorphic computing, nanomagnetism, nanophotonics", "J. C. Gartside"),
 ("alex-wright", "Alex Wright", "pdra", "Magnonics, nanomagnetism", "A. Wright; A. J. Wright"),
 ("jakub-dranczewski", "Jakub Dranczewski", "pdra", "Nanophotonics, neuromorphic computing", "J. Dranczewski"),
 ("shugo-yoshii", "Shugo Yoshii", "pdra", "Magnonics, photon-magnon coupling", "S. Yoshii"),
 ("xing-chen", "Xing Chen", "pdra", "Neuromorphic algorithms, nanophotonics", "X. Chen"),
 ("tingjun-zheng", "Tingjun Zheng", "phd", "Magnonics, magneto-optics", "T. Zheng"),
 ("tobias-farchy", "Tobias Farchy", "phd", "Neuromorphic computing, nanophotonics, magnetism", "T. Farchy"),
 ("max-roxburgh", "Max Roxburgh", "phd", "Neuromorphic computing, algorithms, architectures", "M. Roxburgh"),
 ("milo-thomas", "Milo Thomas", "phd", "Nanomagnetism, neuromorphics", "M. Thomas"),
 ("inigo-lara", "Inigo Lara", "phd", "Neuromorphics, photonics", "I. Lara"),
 ("thierry-leclerc", "Thierry LeClerc", "phd", "Neuromorphics, photonics", "T. LeClerc"),
 ("enrico-bianco", "Enrico Bianco", "phd", "Neuromorphics, photonics", "E. Bianco"),
 ("anna-fischer", "Anna Fischer", "past", "", "A. Fischer"),
 ("eunju-moon", "Eunju Moon", "past", "", "E. Moon"),
 ("zeling-xiong", "Zeling Xiong", "past", "", "Z. Xiong"),
]
ROLE = {"lead": "Group lead", "pdra": "Postdoctoral researcher", "phd": "PhD student", "past": "Former member"}

# shared paper data for member pages
_os.makedirs(_os.path.join(OUT, "data"), exist_ok=True)
with open(_os.path.join(OUT, "data/papers.json"), "w") as f:
    json.dump([{"cat": CAT[p[1]], "year": p[0], "title": p[1], "authors": p[2], "journal": p[3], "vol": p[4], "doi": p[5], "arxiv": p[6]} for p in P],
              f, ensure_ascii=False, indent=0)

STARTER_HELP = '''<!--
THIS IS YOUR PAGE. Edit this file on GitHub (open it, click the pencil icon, then Commit changes).

The lines between the --- marks above are your details. Fill in what you like and leave the rest blank.
  photo:       your photo file in this folder (square or portrait works best)
  paper_name:  how your name appears in author lists, e.g. J. Smith. Your papers are then listed automatically.
               Several spellings? Separate them with ;  e.g.  J. Smith; J. A. Smith
  email, website, scholar, orcid, github, linkedin:  paste full links (orcid can be just the ID)
  cv:          upload cv.pdf to this folder, then write  cv: cv.pdf

Below the second --- is your page. Write normally:
  A blank line starts a new paragraph.
  ## Heading            makes a section heading
  - item                makes a bullet list
  [text](https://...)   makes a link
  ![caption](art.jpg)   shows an image you uploaded to this folder; several image lines in a row make a gallery
  You can also paste embed code (YouTube, SoundCloud, Bandcamp) on its own lines.

To upload images or files: open this folder on GitHub, Add file, Upload files.
This note is invisible on the site. Delete it whenever you like.
-->
'''

def starter(slug, name, grp, topics, pname):
    extra = ""
    if slug == "jack-gartside":
        extra = ("Assistant Professor in the Department of Physics at Imperial College London and Royal Academy of Engineering "
                 "Research Fellow. Visiting Professor at Tohoku University. \n\n"
                 "Also makes music as SDOU and Son of Kent: see [Tunes](../music.html).\n")
    return f'''---
name: {name}
role: {ROLE[grp]}
topics: {topics}
photo: photo.jpg
paper_name: {pname}
email:
website:
scholar:
orcid:
github:
linkedin:
cv:
---
{STARTER_HELP}
{extra}'''

import re as _re
def _member_papers(pname):
    """The member's papers, built into the page so they show even if the script's fetch fails.
    Same matching rule as js/member.js, which refreshes the list from profile.md when it can."""
    names = [n.strip() for n in (pname or "").split(";") if n.strip()]
    out = []
    for p in P:
        year, title, authors, journal, vol, doi, arx, _ = p
        if not any(_re.search(r"(^|, |including )" + _re.escape(n) + r"(,|$)", authors) for n in names): continue
        url = f"https://doi.org/{doi}" if doi else f"https://arxiv.org/abs/{arx}"
        venue = "arXiv preprint" if journal == "arXiv" else journal
        vol_html = (vol if vol.startswith(",") else f" {vol}") if vol else ""
        links = []
        if doi: links.append(f'<a href="https://doi.org/{doi}">Journal</a>')
        if arx: links.append(f'<a href="https://arxiv.org/abs/{arx}">arXiv</a>')
        out.append(f'''<li><span class="cat">nm.{CAT[title]:03d}</span><a class="title" href="{url}">{title}</a>
      <p class="authors">{authors}</p>
      <p class="meta"><span class="journal">{venue}</span>{vol_html} ({year})</p>
      <p class="rel-links">{"&ensp; ".join(links)}</p></li>''')
    return out

def member_shell(slug, name, grp, topics, pname=""):
    pre = "../"; mp = _member_papers(pname)
    return (head(f"{name} | Neuromorphic Metamaterials", f"{name}, {ROLE[grp]}, Neuromorphic Metamaterials group, Imperial College London.", pre)
     + header("people.html", pre)
     + field("band", name.lower())
     + f'''
<main>
  <!-- This page is filled in from {slug}/profile.md. Edit that file, not this one. -->
  <article id="member" data-slug="{slug}">
    <section class="block member-head">
      <img class="photo" id="m-photo" src="{slug}/photo.jpg" alt="{name}">
      <div>
        <p class="role" id="m-role">{ROLE[grp]}</p>
        <p class="m-topics" id="m-topics">{topics}</p>
        <p class="rel-links m-links" id="m-links"></p>
        <div class="prose m-body" id="m-body"></div>
      </div>
    </section>
    <section class="block" id="m-papers-block"{"" if mp else " hidden"}>
      <h2 class="section-title">Papers</h2>
      <ol class="pubs" id="m-papers">{"".join(mp)}</ol>
    </section>
  </article>
  <p class="block back"><a href="../people.html">All team members</a></p>
</main>
''' + foot(pre, f'<script src="{pre}js/member.js?v={V}"></script>\n'))

for slug, name, grp, topics, pname in TEAM:
    d = _os.path.join(OUT, "team", slug); _os.makedirs(d, exist_ok=True)
    prof = _os.path.join(d, "profile.md")
    if not _os.path.exists(prof):            # never overwrite a member's own edits
        open(prof, "w").write(starter(slug, name, grp, topics, pname))
    write(f"team/{slug}.html", member_shell(slug, name, grp, topics, pname))

def card(slug, name, grp, topics):
    t = f'<span class="topic">{topics}</span>' if topics else ""
    return f'''      <li><a class="member-card" href="team/{slug}.html"><img src="team/{slug}/photo.jpg" alt="" loading="lazy"><span class="name">{name}</span>{t}</a></li>'''
def grid(g, cls="team-grid"):
    return f'<ul class="{cls}">\n' + "\n".join(card(s, n, gg, t) for s, n, gg, t, _ in TEAM if gg == g) + "\n    </ul>"

write("people.html", head("Team | Neuromorphic Metamaterials", "Members of the Neuromorphic Metamaterials group, Imperial College London.")
 + header("people.html")
 + field("band", "team")
 + f'''
<main>
  <section class="block">
    <h2 class="section-title">Postdoctoral researchers</h2>
    {grid("pdra")}
  </section>

  <section class="block">
    <h2 class="section-title">PhD students</h2>
    {grid("phd")}
  </section>

  <section class="block">
    <h2 class="section-title">Group lead</h2>
    <article class="pi">
      <a class="member-card" href="team/jack-gartside.html"><img src="assets/people/jack.jpg" alt="Jack Gartside, sitting with his dog tucked into his fleece"></a>
      <div class="prose">
        <p class="pi-name"><a class="plain" href="team/jack-gartside.html">jack c. gartside</a></p>
        <p>Assistant Professor in the Department of Physics at Imperial College London and Royal Academy of Engineering Research Fellow. Visiting Professor at Tohoku University.</p>
        <p><a href="mailto:{EMAIL}">Email</a>&ensp; <a href="{SCHOLAR}">Google Scholar</a></p>
      </div>
    </article>
  </section>

  <section class="block">
    <h2 class="section-title">Past members</h2>
    {grid("past", "team-grid small")}
  </section>
</main>
''' + FOOT)
