# ---------------- network (from network/collaborators.md and network/photos/) ----------------
_np = os.path.join(ROOT, "network", "collaborators.md")
_pd = os.path.join(ROOT, "network", "photos")
_photos = {}
if os.path.isdir(_pd):
    for f in os.listdir(_pd):
        s, ext = os.path.splitext(f)
        if ext.lower() in IMG | {".heic", ".heif"}: _photos[slugify(s)] = os.path.join(_pd, f)

NET, _order_g = [], []
for name, meta, _ in entries(read(_np)):
    slug = slugify(name)
    grp = meta.get("group", "") or "Collaborators"
    if grp not in _order_g: _order_g.append(grp)
    src = os.path.join(_pd, meta["photo"]) if meta.get("photo") else _photos.get(slug)
    img = ""
    if src and os.path.isfile(src) and publish_file(src, os.path.join(OUT, "assets", "network", slug + ".jpg"), square=600):
        img = f"assets/network/{slug}.jpg"
    elif meta.get("photo"):
        warn(_np, f'{name}: no photo called "{meta["photo"]}" in network/photos.')
    NET.append(dict(name=name, slug=slug, where=meta.get("where", ""), link=meta.get("link", ""), group=grp, img=img))

def net_card(e):
    ph = f'<img class="ok" src="{e["img"]}" alt="" loading="lazy">' if e["img"] else ""
    inner = (f'<span class="ph"><span class="mono" aria-hidden="true">{initials(e["name"])}</span>{ph}</span>'
             f'<span class="name">{esc(e["name"])}</span><span class="topic">{esc(e["where"])}</span>')
    if e["link"]:
        return f'      <li><a class="member-card net-card" href="{esc(e["link"])}" target="_blank" rel="noopener">{inner}</a></li>'
    return f'      <li><span class="member-card net-card">{inner}</span></li>'

net_sections = "\n".join(
    f'''  <section class="block">
    <h2 class="section-title">{esc(g)}</h2>
    <ul class="team-grid">
{chr(10).join(net_card(e) for e in NET if e["group"] == g)}
    </ul>
  </section>''' for g in _order_g)

write("network.html", head("Network | Neuromorphic Metamaterials", "Groups and people the Neuromorphic Metamaterials group works with.")
 + header("network.html")
 + field("band", "network")
 + f'''
<main>
  <section class="block">
    <p class="statement">The people and groups we work with.</p>
  </section>

{net_sections}
</main>
''' + FOOT)
