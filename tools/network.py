# Network page: collaborators, grouped by region. Run from make.py via exec.
# Each entry: (slug, name, affiliation, url, region)
# Photo: drop a square-ish image at assets/network/<slug>.jpg and it appears automatically;
# until then the card shows the person's initials.
NET = [
 ("riccardo-sapienza", "Riccardo Sapienza", "Imperial College London", "https://sapienzalab.org/", "imperial"),
 ("dan-goodman", "Dan Goodman", "Imperial College London, Neural Reckoning", "https://neural-reckoning.org/", "imperial"),
 ("will-branford", "Will Branford", "Imperial College London", "https://profiles.imperial.ac.uk/w.branford", "imperial"),
 ("rupert-oulton", "Rupert Oulton", "Imperial College London", "https://profiles.imperial.ac.uk/r.oulton", "imperial"),
 ("mauricio-barahona", "Mauricio Barahona", "Imperial College London", "https://profiles.imperial.ac.uk/m.barahona", "imperial"),
 ("tom-hayward", "Tom Hayward", "University of Sheffield", "https://www.sheffield.ac.uk/cmbe/people/academic-staff/tom-hayward", "uk"),
 ("eleni-vasilaki", "Eleni Vasilaki", "University of Sheffield", "https://staffwww.dcs.shef.ac.uk/people/E.Vasilaki/", "uk"),
 ("luca-manneschi", "Luca Manneschi", "University of Sheffield", "https://www.sheffield.ac.uk/dcs/people/academic/luca-manneschi", "uk"),
 ("hidekazu-kurebayashi", "Hidekazu Kurebayashi", "UCL", "https://www.ucl.ac.uk/spintronics/", "uk"),
 ("kirsten-moselund", "Kirsten Moselund", "Paul Scherrer Institute and EPFL", "https://www.psi.ch/en/lnq", "europe"),
 ("benjamin-jungfleisch", "Benjamin Jungfleisch", "TU Graz", "https://sites.udel.edu/mbj/", "europe"),
 ("marco-fanciulli", "Marco Fanciulli", "University of Torino", "https://www.chimica.unito.it/do/docenti.pl/Alias?marco.fanciulli#tab-profilo", "europe"),
 ("michele-perego", "Michele Perego", "CNR-IMM Agrate", "https://www.imm.cnr.it/users/perego-michele", "europe"),
 ("paolo-pintus", "Paolo Pintus", "University of Cagliari", "", "europe"),
 ("tomosato-hioki", "Tomosato Hioki", "University of Tokyo", "https://researchmap.jp/tomosato_hioki", "asia"),
 ("takeshi-seki", "Takeshi Seki", "Tohoku University", "https://magmatelab.imr.tohoku.ac.jp/", "asia"),
 ("troy-dion", "Troy Dion", "Kyushu University", "https://jp.linkedin.com/in/troydion", "asia"),
 ("nathan-youngblood", "Nathan Youngblood", "University of Pittsburgh", "https://pitt-photonics.github.io/", "americas"),
 ("francesco-caravelli", "Francesco Caravelli", "Los Alamos National Laboratory", "https://sites.google.com/site/francescocaravelli", "americas"),
 ("rayd-technologies", "Rayd Technologies", "Neuromorphic photonics spin-out", "https://www.rayd.tech/", "industry"),
]
REGIONS = [("imperial", "Imperial"), ("uk", "UK"), ("europe", "Europe"), ("asia", "Japan"), ("americas", "USA"), ("industry", "Industry")]

def initials(name):
    return "".join(w[0] for w in name.split() if w[0].isalpha())[:2].lower()

def net_card(slug, name, aff, url, _):
    inner = (f'<span class="ph"><span class="mono" aria-hidden="true">{initials(name)}</span>'
             f'<img src="assets/network/{slug}.jpg" alt="" onload="this.classList.add(\'ok\')" onerror="this.remove()"></span>'
             f'<span class="name">{name}</span><span class="topic">{aff}</span>')
    if url:
        return f'      <li><a class="member-card net-card" href="{url}" target="_blank" rel="noopener">{inner}</a></li>'
    return f'      <li><span class="member-card net-card">{inner}</span></li>'

net_sections = "\n".join(
    f'''  <section class="block">
    <h2 class="section-title">{label}</h2>
    <ul class="team-grid">
{chr(10).join(net_card(*e) for e in NET if e[4] == key)}
    </ul>
  </section>''' for key, label in REGIONS if any(e[4] == key for e in NET))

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
