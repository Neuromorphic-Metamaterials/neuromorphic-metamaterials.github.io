# ---------------- team (from team/<folder>/profile.md) ----------------
# Every folder in team/ with a profile.md is a person. Folders starting with _ are ignored (templates).
TEAM_DIR = os.path.join(ROOT, "team")
GROUPS = [("pdra", "Postdoctoral researchers"), ("phd", "PhD students"), ("other", "Master's and project students"),
          ("lead", "Group lead"), ("past", "Past members")]

def group_of(role):
    r = " " + role.lower() + " "
    if re.search(r"former|past|alumn", r): return "past"
    if re.search(r"\b(lead|leader|principal|pi|professor)\b", r): return "lead"
    if re.search(r"\b(msc|masters?|undergrad\w*|visiting|visitor|intern|project student|summer)\b", r): return "other"
    if re.search(r"post-?doc|pdra|research associate|research fellow|\bfellow\b", r): return "pdra"
    if re.search(r"\bph\.?d\b|doctoral|\bstudent\b", r): return "phd"
    return "other"

def surname(name):
    return name.split()[-1].lower() if name.split() else name.lower()

def initials(name):
    return "".join(w[0] for w in name.split() if w[0].isalpha())[:2].upper()

def member_links(meta, base):
    L = []
    add = lambda label, href: href and L.append(f'<a href="{esc(href)}">{label}</a>')
    e = meta.get("email", "")
    if e: add("Email", e if ":" in e else "mailto:" + e)
    add("Website", meta.get("website", ""))
    add("Google Scholar", meta.get("scholar", ""))
    o = meta.get("orcid", "")
    if o: add("ORCID", o if o.startswith("http") else "https://orcid.org/" + o)
    g = meta.get("github", "")
    if g: add("GitHub", g if g.startswith("http") else "https://github.com/" + g)
    add("LinkedIn", meta.get("linkedin", ""))
    cv = meta.get("cv", "")
    if cv: add("CV", url_for(cv, base))
    return "&ensp; ".join(L)

MEMBERS = []
for folder in sorted(os.listdir(TEAM_DIR)):
    d = os.path.join(TEAM_DIR, folder); prof = os.path.join(d, "profile.md")
    if folder.startswith((".", "_")) or not os.path.isfile(prof): continue
    meta, body = front_matter(read(prof))
    name = meta.get("name") or folder.replace("-", " ").title()
    if not meta.get("name"): warn(prof, f"No name: add a line like  name: {name}")
    role = meta.get("role", "")
    if not role: warn(prof, "No role: add  role: PhD student  (or Postdoctoral researcher, Group lead, Former member)")
    slug = slugify(folder)
    # copy everything they uploaded; the photo is shrunk, other pictures too
    photo = meta.get("photo", "") or "photo.jpg"
    has_photo = False
    for f in sorted(os.listdir(d)):
        src = os.path.join(d, f)
        if f == "profile.md" or f.startswith(".") or not os.path.isfile(src): continue
        ok = publish_file(src, os.path.join(OUT, "team", slug, f), max_px=900 if f == photo else 1600)
        if f == photo and ok: has_photo = True
    if not has_photo: warn(prof, f'No photo found called "{photo}" in this folder. Upload one, or fix the photo: line.')
    MEMBERS.append(dict(folder=folder, slug=slug, name=name, role=role or "Group member", group=group_of(role),
                        topics=meta.get("topics", ""), meta=meta, body=body, photo=photo if has_photo else ""))

def portrait(m, pre):
    if m["photo"]:
        return f'<img src="{pre}team/{m["slug"]}/{esc(m["photo"])}" alt="" loading="lazy">'
    return f'<span class="ph"><span class="mono" aria-hidden="true">{initials(m["name"])}</span></span>'

def edit_url(m):
    return f"https://github.com/{REPO}/edit/{BRANCH}/team/{m['folder']}/profile.md"

# ---- one page per person
for m in MEMBERS:
    base = m["slug"] + "/"
    papers = papers_for(m["meta"].get("paper_name", ""))
    plist = "\n".join(pub_li(p, True) for p in papers)
    links = member_links(m["meta"], base)
    photo = f'<img class="photo" src="{esc(m["slug"] + "/" + m["photo"])}" alt="{esc(m["name"])}">' if m["photo"] else \
            f'<span class="photo ph-big"><span class="mono" aria-hidden="true">{initials(m["name"])}</span></span>'
    write(f"team/{m['slug']}.html", head(f"{m['name']} | Neuromorphic Metamaterials",
          esc(f"{m['name']}, {m['role']}, Neuromorphic Metamaterials group, Imperial College London."), "../")
     + header("people.html", "../")
     + field("band slim", f'<span class="as-written">{esc(m["name"])}</span>')
     + f'''
<main>
  <article class="member">
    <section class="block member-head">
      {photo}
      <div>
        <p class="role">{esc(m["role"])}</p>
        <p class="m-topics">{esc(m["topics"])}</p>
        {f'<p class="rel-links m-links">{links}</p>' if links else ''}
        <div class="prose m-body">
{blocks(m["body"], base)}
        </div>
      </div>
    </section>
    {f"""<section class="block">
      <h2 class="section-title">Papers</h2>
      <ol class="pubs">
{plist}
      </ol>
    </section>""" if papers else ""}
  </article>
  <p class="block back"><a href="../people.html">All team members</a><a class="edit-link" href="{edit_url(m)}">edit this page</a></p>
</main>
''' + foot("../"))

# ---- the team page
def card(m):
    t = f'<span class="topic">{esc(m["topics"])}</span>' if m["topics"] else ""
    cls = "member-card" if m["photo"] else "member-card net-card"
    return f'      <li><a class="{cls}" href="team/{m["slug"]}.html">{portrait(m, "")}<span class="name">{esc(m["name"])}</span>{t}</a></li>'

def first_para(body):
    for chunk in re.split(r"\n\s*\n", body.strip()):
        if chunk.strip() and not chunk.lstrip().startswith(("#", "!", "-", "<")):
            return inline(" ".join(chunk.split()), "team/")
    return ""

sections = []
for key, label in GROUPS:
    ms = sorted((m for m in MEMBERS if m["group"] == key), key=lambda m: (surname(m["name"]), m["name"]))
    if not ms: continue
    if key == "lead":
        blocks_ = []
        for m in ms:
            links = member_links(m["meta"], f'team/{m["slug"]}/')
            blocks_.append(f'''    <article class="pi">
      <a class="member-card{'' if m['photo'] else ' net-card'}" href="team/{m['slug']}.html">{portrait(m, '')}</a>
      <div class="prose">
        <p class="pi-name"><a class="plain" href="team/{m['slug']}.html">{esc(m['name'])}</a></p>
        <p>{first_para(m['body'])}</p>
        {f'<p>{links}</p>' if links else ''}
      </div>
    </article>''')
        sections.append(f'''  <section class="block">
    <h2 class="section-title">{label}</h2>
{chr(10).join(blocks_)}
  </section>''')
    else:
        cls = "team-grid small" if key == "past" else "team-grid"
        sections.append(f'''  <section class="block">
    <h2 class="section-title">{label}</h2>
    <ul class="{cls}">
{chr(10).join(card(m) for m in ms)}
    </ul>
  </section>''')

write("people.html", head("Team | Neuromorphic Metamaterials", "Members of the Neuromorphic Metamaterials group, Imperial College London.")
 + header("people.html")
 + field("band", "team")
 + f'''
<main>
{chr(10).join(sections)}
</main>
''' + FOOT)
