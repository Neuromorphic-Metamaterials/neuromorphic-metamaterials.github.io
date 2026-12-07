"""Builds the group website from the files in this repository.

    python build/build.py          writes the finished site into _site/

On GitHub this runs automatically after every change (.github/workflows/site.yml) and the result is published.
Content lives in team/, news/, network/ and publications/; the design (css, js, fonts, images) in site/.
Page layouts and the fixed text of the main pages are in this file."""
import os, sys, time, re, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "_site")
V = time.strftime("%Y%m%d%H%M")
REPO = "Neuromorphic-Metamaterials/neuromorphic-metamaterials.github.io"
PALETTE = os.environ.get("NM_PALETTE", "colour")   # "mono": every simulation in black and white (the KAN classifier keeps its two colours)
SITE = "https://neuromorphic-metamaterials.github.io/"   # the public address, for the news feed   # for the "edit this page" links
BRANCH = "main"

exec(open(os.path.join(HERE, "content.py"), encoding="utf-8").read())
# start from a clean copy of the design files
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(os.path.join(ROOT, "site"), OUT, ignore=shutil.ignore_patterns("README.md", ".*"))
open(os.path.join(OUT, ".nojekyll"), "w").close()
EMAIL = "your.email@imperial.ac.uk"
SCHOLAR = "#"

MARK = '''<svg class="nm" viewBox="0 0 1612.0 585.0" aria-hidden="true"><g transform="translate(-46.0,581.0) scale(1,-1)"><path transform="translate(0.0,0)" d="M50 0V577H265V387L222 433Q254 495 308.5 526.0Q363 557 430 557Q493 557 544.0 531.5Q595 506 624.5 452.0Q654 398 654 312V0H428V273Q428 324 410.0 345.5Q392 367 361 367Q338 367 318.5 356.5Q299 346 287.5 322.0Q276 298 276 257V0Z"/><path transform="translate(662.0,0)" d="M50 0V577H265V390L221 434Q252 496 304.0 526.5Q356 557 420 557Q492 557 547.5 519.5Q603 482 622 401L553 412Q583 480 640.5 518.5Q698 557 774 557Q836 557 885.5 531.5Q935 506 963.5 452.0Q992 398 992 312V0H766V273Q766 324 749.0 345.5Q732 367 705 367Q685 367 669.0 357.0Q653 347 643.5 325.5Q634 304 634 267V0H408V273Q408 324 392.0 345.5Q376 367 347 367Q327 367 311.0 357.0Q295 347 285.5 325.5Q276 304 276 267V0Z"/></g></svg>'''

NAV = [("news.html", "news"), ("research.html", "research"), ("publications.html", "publications"), ("people.html", "team"), ("network.html", "network"), ("funding.html", "funding"), ("music.html", "tunes"), ("join.html", "join")]

def head(title, desc, pre=""):
    return f"""<!doctype html>
<html lang="en-GB"{' data-palette="mono"' if PALETTE == "mono" else ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#070707">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<link rel="icon" href="{pre}assets/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/atom+xml" title="Neuromorphic Metamaterials news" href="{pre}news/feed.xml">
<script>/* lite mode for phones, low-memory devices and data saver: the same interactions, less memory and battery.
   Force it with ?lite=1 (or off with ?lite=0) */
(function () {{ var q = (location.search.match(/[?&]lite=([01])/) || [])[1], c = navigator.connection;
var lite = q ? q === '1' : (matchMedia('(max-width: 700px)').matches || (navigator.deviceMemory && navigator.deviceMemory < 4) || (c && c.saveData));
if (lite) document.documentElement.setAttribute('data-lite', '');
var pq = (location.search.match(/[?&]palette=(mono|colour)/) || [])[1];   /* ?palette=mono or ?palette=colour to compare */
if (pq === 'mono') document.documentElement.setAttribute('data-palette', 'mono'); else if (pq) document.documentElement.removeAttribute('data-palette'); }})();</script>
<link rel="preload" href="{pre}fonts/DMSans.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="{pre}fonts/ArchivoBlack.woff" as="font" type="font/woff" crossorigin>
<script>/* trial: heading settings, one picked per load. Force with ?head=<name>; hover the title to see which one it is */
(function () {{ var H = ['tight', 'open', 'w30', 'w38', 'x24', 'x30', 'xx30'];
var arg = function (k) {{ return (location.search.match(new RegExp('[?&]' + k + '=([a-z0-9]+)')) || [])[1]; }};
var q = arg('head');
var h = H.indexOf(q) >= 0 ? q : 'tight';   // title page: always the staggered tight setting
document.documentElement.dataset.head = h;
document.documentElement.dataset.fx = arg('fx') === 'none' ? 'none' : 'print';
document.addEventListener('DOMContentLoaded', function () {{ var t = document.querySelector('.field.full h1'); if (t) t.title = 'heading: ' + h; }}); }})();</script>
<link rel="stylesheet" href="{pre}css/site.css?v={V}">
</head>
<body>
"""

def header(current, pre=""):
    items = []
    for h, t in NAV:
        cur = ' aria-current="page"' if h == current else ''
        items.append(f'<a href="{pre}{h}"{cur}>{t}</a>')
    links = "\n    ".join(items)
    return f"""<header class="site-head">
  <a class="mark" href="{pre}index.html"><img class="nm-box" src="{pre}assets/nm-box-nav.png" alt="" width="65" height="30"><span class="mark-word">neuromorphic metamaterials</span></a>
  <nav aria-label="Main">
    {links}
  </nav>
</header>
"""

RUN = "/ physical learning in nanoscale matter / neuromorphic metamaterials group / emergent nonlinear dynamics "


FXSVG = """  <svg class="fx-defs" width="0" height="0" aria-hidden="true" focusable="false">
    <!-- weathered print on the banner heading (o4): ink bleed, xerox grit and dots, colour misregistration on hover.
         js/heading.js animates it: nothing slides; the noise fields cross-fade and re-roll while invisible. -->
    <filter id="fx-print" x="-6%" y="-35%" width="112%" height="170%" color-interpolation-filters="sRGB">
      <feTurbulence id="fx-ba" type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="5" result="na"/>
      <feTurbulence id="fx-bb" type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="17" result="nb"/>
      <feComposite id="fx-bm" in="na" in2="nb" operator="arithmetic" k2=".5" k3=".5" result="n1"/>
      <feDisplacementMap id="fx-d1" in="SourceAlpha" in2="n1" scale="5.6" xChannelSelector="R" yChannelSelector="G" result="w"/>
      <feGaussianBlur id="fx-b1" in="w" stdDeviation="1.85" result="b"/>
      <feComponentTransfer in="b" result="ink0"><feFuncA type="table" tableValues="0 0 .2 1 1"/></feComponentTransfer>
      <feTurbulence id="fx-ga" type="fractalNoise" baseFrequency=".75" numOctaves="1" seed="4" result="ga"/>
      <feTurbulence id="fx-gb" type="fractalNoise" baseFrequency=".75" numOctaves="1" seed="23" result="gb"/>
      <feComposite id="fx-gm" in="ga" in2="gb" operator="arithmetic" k2=".5" k3=".5" result="n2"/>
      <feDisplacementMap id="fx-d2" in="ink0" in2="n2" scale="1" xChannelSelector="R" yChannelSelector="G" result="ink1"/>
      <feTurbulence id="fx-s0" type="fractalNoise" baseFrequency=".6 .28" numOctaves="1" seed="31" result="s0"/>
      <feColorMatrix id="fx-m0" in="s0" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1" result="k0"/>
      <feComposite in="ink1" in2="k0" operator="in" result="p0"/>
      <feTurbulence id="fx-s1" type="fractalNoise" baseFrequency=".6 .28" numOctaves="1" seed="47" result="s1"/>
      <feColorMatrix id="fx-m1" in="s1" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1" result="k1"/>
      <feComposite in="p0" in2="k1" operator="in" result="p1"/>
      <feTurbulence id="fx-s2" type="fractalNoise" baseFrequency=".6 .28" numOctaves="1" seed="59" result="s2"/>
      <feColorMatrix id="fx-m2" in="s2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1" result="k2"/>
      <feComposite in="p1" in2="k2" operator="in" result="ink"/>
      <feFlood id="fx-fg" flood-color="#d7aa52" flood-opacity="0"/><feComposite in2="ink" operator="in"/><feOffset id="fx-og" result="g"/>
      <feFlood id="fx-fb" flood-color="#8fb6e6" flood-opacity="0"/><feComposite in2="ink" operator="in"/><feOffset id="fx-ob" result="bl"/>
      <feBlend in="g" in2="bl" mode="screen" result="plates"/>
      <feFlood flood-color="#e8e4d8"/><feComposite in2="ink" operator="in" result="main"/>
      <feMerge><feMergeNode in="plates"/><feMergeNode in="main"/></feMerge>
    </filter>
  </svg>"""

NOTE = """  <div class="field-note" aria-live="polite">
    <p class="field-pick" id="field-pick"></p>
    <button class="field-about" type="button" aria-expanded="false" onclick="var n = this.parentNode; n.classList.toggle('open'); this.setAttribute('aria-expanded', n.classList.contains('open'))">about</button>
    <p class="field-caption" id="field-caption"></p>
    <div class="field-ctl" id="field-ctl" hidden></div>
    <div class="field-out" id="field-out" hidden></div>
  </div>"""
def field(kind, title_html, lede="", sub=None, live=None):
    lede_html = f'\n      <p class="lede">{lede}</p>' if lede else ""
    sub_html = f'\n      <p class="spaced">{sub}</p>' if sub else ""
    run = f'<span>{RUN}</span>' * 3
    return f"""
<!-- Live background: one of three simulations, picked at random on each page load (js/fields.js). -->
<section class="field {kind}">
  {'<canvas id="tissue" class="tissue" data-chrome data-sc="1" data-dens="75000" data-r=".11" aria-hidden="true"></canvas>' if live == "tissue" else '<canvas id="field" aria-hidden="true"></canvas>'}
  {'' if live == "tissue" else '<div class="field-scroll" id="field-scroll" hidden><span>scroll here</span></div>'}
  <div class="run" aria-hidden="true"><div class="run-track">{run}</div><div class="run-track">{run}</div></div>
  {'<img class="field-logo" src="assets/nm-disc.png" data-field="assets/nm-disc-field.png" alt="nm, the Neuromorphic Metamaterials logo" width="840" height="840">' if live == "tissue" else ''}
{FXSVG}
  <div class="field-text">
    <div>
      <h1>{title_html}</h1>{sub_html}{lede_html}
    </div>
  </div>
{NOTE if live != "tissue" else ""}
</section>
"""

def foot(pre="", scripts=""):
    return f"""
<footer class="site-foot">
  <p class="ends"><span>neuromorphic metamaterials</span><span class="line" aria-hidden="true"></span><span>emergent nonlinear dynamics</span></p>
  <div class="foot-cols">
    <p>Department of Physics<br>Blackett Laboratory<br>Imperial College London<br>South Kensington Campus<br>London SW7 2AZ</p>
    <p><a href="mailto:{EMAIL}">{EMAIL}</a><br><a href="{SCHOLAR}">Google Scholar</a></p>
  </div>
</footer>
{scripts}<script src="{pre}js/fields.js?v={V}"></script>
<script src="{pre}js/heading.js?v={V}"></script>
</body>
</html>
"""
FOOT = foot()

PUBS = {
  "2022": [("Reconfigurable training and reservoir computing in an artificial spin-vortex ice via spin-wave fingerprinting", "J. C. Gartside et al.", "Nature Nanotechnology")],
  "2021": [("Reconfigurable magnonic mode-hybridisation and spectral control in a bicomponent artificial spin ice", "J. C. Gartside et al.", "Nature Communications")],
  "2018": [("Realization of ground state in artificial kagome spin ice via topological defect-driven magnetic writing", "J. C. Gartside et al.", "Nature Nanotechnology")],
}
def pub_li(t, a, j):
    return f'''      <li><a class="title" href="#">{t}</a><p class="meta">{a} <span class="journal">{j}</span></p></li>'''

def write(name, html):
    path = os.path.join(OUT, name); os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f: f.write(html)

exec(open(os.path.join(HERE, "pubs.py"), encoding="utf-8").read())

# ---------------- index ----------------
all_years = ""
for _y in sorted({p[0] for p in P}, reverse=True):
    _items = "\n".join(pub_li(p) for p in P if p[0] == _y)
    all_years += f'''
    <div class="pub-year">
      <h2>{_y}</h2>
      <ol class="pubs">
{_items}
      </ol>
    </div>
'''

recent = "\n".join(pub_li(p, True) for p in [x for x in P if x[1].startswith(("Learning nonlinear heterogeneity","Few-shot neuromorphic","Ultrastrong magnon","Task-adaptive","Neuromorphic overparameterisation","Reconfigurable training","Realization of ground"))])
write("index.html", head("Neuromorphic Metamaterials | Imperial College London",
  "The Neuromorphic Metamaterials group at Imperial College London builds computing hardware from the physics of nanoscale magnets, light and electrons.")
 + header("index.html")
 + field("full", 'neuromorphic<span class="l2">metamaterials</span>',
         sub="research group",
         lede="We build computing hardware from the physics of nanoscale magnets, light and electrons, and train the material itself to learn.",
         live="tissue")
 + f'''
<main>
  <section class="block">
    <p class="statement">Conventional AI hardware fights its substrate. It demands identical devices, digital precision and an external training loop. We take the opposite route: a physical system's own dynamics, nonlinearity and variability do the computation, and the system is trained in place.</p>
    <div class="prose follow">
      <p class="quiet">Our working thesis is that device heterogeneity is a computational asset, not a defect. We are a group of physicists and engineers in the Department of Physics at Imperial College London.</p>
    </div>
  </section>

  <section class="block">
    <h2>our work</h2>
    <div class="themes">
      <div><h3><a href="research.html#nanomagnetic">Nanomagnetic physics &amp; networks</a></h3><p>Artificial spin ice and nanomagnet arrays host rich emergent many-body physics and memory dynamics, we study these, develop ways to write states, and implement physical learning systems within these nanomagnetic networks.</p></div>
      <div><h3><a href="research.html#magnonics">Reconfigurable magnonics</a></h3><p>GHz spin waves whose spectrum is programmed by the magnetic state.</p></div>
      <div><h3><a href="research.html#photonics">Neuromorphic photonics</a></h3><p>Random network lasers and magneto-photonic hardware for fast, low-energy vision.</p></div>
      <div><h3><a href="research.html#learning">Physical learning</a></h3><p>Physical networks of nonlinear silicon devices, with learnable nonlinear dynamics - including Kolmogorov-Arnold networks.</p></div>
    </div>
  </section>

  <section class="block compact">
    <h2>selected papers</h2>
    <ol class="pubs">
{recent}
    </ol>
  </section>

  <section class="block" id="all-papers">
    <h2>All papers</h2>
{all_years}
  </section>

  <section class="block">
    <h2>Join us</h2>
    <div class="prose"><p>We are looking for PhD students and postdocs who want to build hardware that learns. <a href="join.html">How to apply</a>.</p></div>
  </section>
</main>
''' + foot("", f'<script src="js/tissue.js?v={V}"></script>\n'))

# ---------------- research ----------------
write("research.html", head("Research | Neuromorphic Metamaterials", "Research themes of the Neuromorphic Metamaterials group: nanomagnetic physics and networks, magnonics, neuromorphic photonics and physical learning.")
 + header("research.html")
 + field("band", "research")
 + '''
<main>
  <section class="block">
    <p class="statement">We work across nanomagnetic, photonic and nanoelectronic substrates. The common question is how to make a physical system compute and learn using the physics it already has.</p>
  </section>

  <section class="block">
    <article class="theme-section" id="nanomagnetic">
      <h2>Nanomagnetic physics &amp; networks</h2>
      <div class="prose">
        <p>Artificial spin ice is a lattice of nanomagnets, each small enough to behave as a single macrospin. The array has a vast number of stable, reconfigurable microstates. We use these as physical neural networks.</p>
        <p>We have developed ways to write arbitrary microstates, to read them out through their spin-wave spectra, and to use the resulting dynamics for reservoir computing and learning.</p>
      </div>
    </article>

    <article class="theme-section" id="magnonics">
      <h2>Reconfigurable magnonics</h2>
      <div class="prose">
        <p>Spin waves carry information at GHz frequencies with low dissipation. In nanomagnet arrays their spectrum is set by the magnetic configuration, so rewriting the state reprograms the signal processing.</p>
        <p>Current work couples magnonic systems to integrated photonics for optical readout, and links spin-torque oscillators through shared microwave lines.</p>
        <p class="funded">Funded by EPSRC.</p>
      </div>
    </article>

    <article class="theme-section" id="photonics">
      <h2>Neuromorphic photonics</h2>
      <div class="prose">
        <p>A random network laser is a mesh of waveguides in a gain medium. Shaping the optical pump with a micromirror array changes which modes lase, giving a fast, high-dimensional optical system that can be trained.</p>
        <p>We design these networks with graph theory, train them through digital twins, and build magneto-photonic hardware for low-energy machine vision. Our spin-out, Rayd Technologies, takes neuromorphic photonics towards products.</p>
        <p class="funded">Funded by the ERC Starting Grant MORPHON and Innovate UK.</p>
      </div>
    </article>

    <article class="theme-section" id="learning">
      <h2>Physical learning</h2>
      <div class="prose">
        <p>We build physical networks of nonlinear silicon devices whose response curves differ from one device to the next, and learn their nonlinear dynamics directly in hardware. These include Kolmogorov-Arnold networks, which put learnable nonlinear functions on the connections between neurons.</p>
        <p>We study how device heterogeneity shapes what these networks can learn. Target applications include sensors that recalibrate as they drift and hardware that recovers from damage.</p>
        <p class="funded">Funded by the EIC Pathfinder project KAN-DO-IT.</p>
      </div>
    </article>
  </section>

  <section class="block">
    <div class="prose">
      <h2>Funding</h2>
      <p>Our work is supported by the European Research Council, the European Innovation Council, EPSRC, the Royal Academy of Engineering and Innovate UK.</p>
    </div>
  </section>
</main>
''' + FOOT)

# ---------------- publications ----------------
notable = "\n".join(pub_li(p, True) for p in P if p[7])
years = ""
for y in sorted({p[0] for p in P}, reverse=True):
    items = "\n".join(pub_li(p) for p in P if p[0] == y)
    years += f'''
    <div class="pub-year">
      <h2>{y}</h2>
      <ol class="pubs">
{items}
      </ol>
    </div>
'''
write("publications.html", head("Publications | Neuromorphic Metamaterials", "Publications from the Neuromorphic Metamaterials group, Imperial College London.")
 + header("publications.html")
 + field("band", "publications")
 + f'''
<main>
  <section class="block tight-top" id="notable">
    <p class="rel-links scholar"><a href="{SCHOLAR}">Google Scholar</a></p>
    <h2 class="section-title">selected papers</h2>
    <ol class="pubs notable">
{notable}
    </ol>
  </section>

  <section class="block" id="all">
    <h2 class="section-title">All papers</h2>
{years}
  </section>
</main>
''' + FOOT)

exec(open(os.path.join(HERE, "team.py"), encoding="utf-8").read())

# ---------------- join ----------------
write("join.html", head("Join us | Neuromorphic Metamaterials", "PhD and postdoctoral opportunities in the Neuromorphic Metamaterials group, Imperial College London.")
 + header("join.html")
 + field("band", "join us")
 + f'''
<main>
  <section class="block">
    <p class="statement">We recruit from diverse backgrounds: physics, materials, engineering, electronics and computer science.</p>
  </section>

  <section class="block">
    <div class="themes">
      <div>
        <h3>PhD students</h3>
        <p>Projects span nanofabrication, magnetic and optical measurement, device modelling and learning algorithms. Most students do some of each. Funded places are advertised through the Department of Physics; we also support applications for external scholarships.</p>
      </div>
      <div>
        <h3>Postdocs</h3>
        <p>We advertise funded positions when they open. We are also happy to support fellowship applications from strong candidates whose interests overlap with ours.</p>
      </div>
      <div>
        <h3>Collaborators</h3>
        <p>We work with academic and industrial partners on unconventional computing, nanomagnetism, magnonics, photonics and hardware learning. Get in touch if you see a fit.</p>
      </div>
      <div>
        <h3>Undergraduate and MSc projects</h3>
        <p>Imperial students can take projects with the group through the department's project allocation.</p>
      </div>
    </div>
  </section>

</main>

<section class="topo topo-join" aria-labelledby="join-contact">
  <div class="cream-card join-card">
    <h2 id="join-contact" class="card-big">Send a CV and a short note on what you would like to work on.</h2>
    <p class="card-link"><a href="mailto:{EMAIL}">{EMAIL}</a></p>
  </div>
</section>
''' + foot("", f'<script src="assets/topo/field.js?v={V}"></script>\n<script src="js/topo.js?v={V}"></script>\n'))

# ---------------- funding ----------------
# Edit FUNDS to add or change projects: (funder, programme / project, role, years)
FUNDS = [
 ("European Research Council", "Starting Grant MORPHON: low-data neuromorphic computing with magneto-photonic hardware", "PI", "2025 to 2030"),
 ("European Innovation Council", "Pathfinder KAN-DO-IT: physical Kolmogorov-Arnold networks", "Partner", "from 2026"),
 ("Royal Academy of Engineering", "Research Fellowship", "PI", "2022 to 2027"),
 ("EPSRC", "Artificial spin ice for rewriteable magnonics", "Co-I", "2023 to 2026"),
 ("EPSRC", "Early Career Researcher International Collaboration Grant", "PI", "2024 to 2026"),
 ("EPSRC", "Impact Acceleration Account", "PI", "2024"),
 ("EPSRC", "Impact Acceleration Award", "Co-I", ""),
 ("EPSRC International Spintronic Network", "Pump-priming award", "PI", "2023"),
 ("US Department of Energy", "Light-matter interactions in artificial spin lattices", "Co-I", "from 2024"),
 ("Imperial College London", "President's Fund for Frontier Research", "PI", "2025 to 2028"),
 ("Imperial College London", "President's Excellence Fund for Frontier Research", "Co-I", ""),
 ("Imperial College London", "Deep Tech Prime", "Co-I", ""),
]
fund_rows = "\n".join(f"""      <li>
        <span class="fund-who">{w}</span>
        <span class="fund-what">{t}</span>
        <span class="fund-meta">{r}{(" / " + y) if y else ""}</span>
      </li>""" for w, t, r, y in FUNDS)

exec(open(os.path.join(HERE, "network.py"), encoding="utf-8").read())
exec(open(os.path.join(HERE, "news.py"), encoding="utf-8").read())

write("funding.html", head("Funding | Neuromorphic Metamaterials", "Funded projects of the Neuromorphic Metamaterials group, and the organisations that support our work.")
 + header("funding.html")
 + field("band", "funding")
 + f"""
<main>
  <section class="block">
    <p class="statement">Our work is possible because of the people and organisations who fund it. We thank them all.</p>
  </section>

  <section class="block">
    <h2>projects</h2>
    <ol class="funds">
{fund_rows}
    </ol>
  </section>

</main>

<section class="blue-band" aria-labelledby="ack">
    <h2 id="ack">acknowledgements</h2>
    <div class="prose">
      <p>This work has received funding from the European Research Council (ERC) under the European Union's Horizon Europe research and innovation programme, from the European Innovation Council, from the Engineering and Physical Sciences Research Council (EPSRC, part of UK Research and Innovation), from the Royal Academy of Engineering, from the US Department of Energy, and from Imperial College London.</p>
      <p class="quiet">Views and opinions expressed are those of the authors only and do not necessarily reflect those of the European Union or the granting authorities.</p>
    </div>
</section>
""" + FOOT)

# ---------------- music ("Tunes") ----------------
# Releases newest first. links: list of (label, url). CHECK before going live.
REL = [
 ("2020", "Self-Assembly of Myriad Heterostructures", "SDOU",
  "Pinkman Broken Dreams, PBD16, 12 inch",
  "Self-Assembly of Myriad Heterostructures; Mick Wills Remix; Dance Mix",
  [("Bandcamp", "https://pinkman.bandcamp.com/"),
   ("Discogs", "https://www.discogs.com/search?q=Scientific+Dreamz+Of+U+Self+Assembly&type=release")]),
 ("2016", "Afloat, On Complex Wings", "SDOU",
  "Tabernacle Records, TABR035, 12 inch EP",
  "Disintegration Rhythm; Dreamz of a Psychic Europe; Precision Monolithics {Nitebar Adjustment}; New Dreamz of the Flesh",
  [("Bandcamp", "https://tabernaclerecords.bandcamp.com/merch/tabr035-scientific-dreamz-of-u-afloat-on-complex-wings"),
   ("Discogs", "https://www.discogs.com/release/8153466-Scientific-Dreamz-Of-U-Afloat-On-Complex-Wings"),
   ("YouTube", "https://www.youtube.com/watch?v=pS8uWK7Nqr4")]),
 ("2015", "The Dreamcode", "Junior Loves and SDOU",
  "1080p, 1080P40, cassette and digital",
  "Split album. SDOU side: Precision Monolithics; Sacred Fractal Geometry; Ascension Protocol {Emancipation in the Grid}; Empathy Field Generation {7AM Affirmation}; Levitation ~ Holography",
  [("Bandcamp", "https://1080pcollection.bandcamp.com/album/the-dreamcode"),
   ("Discogs", "https://www.discogs.com/release/6895227-Junior-Loves-Scientific-Dreamz-Of-U-The-Dreamcode"),
   ("YouTube", "https://www.youtube.com/watch?v=zcoN6_qKxaU")]),
 ("2014", "R-Zone 11", "SDOU, released anonymously on R-Zone",
  "R-Zone, RZONE011, 12 inch",
  "Visions of a Deepweb; Xochis Awakening; Positive Sequence",
  [("Bandcamp", "https://r-zone.bandcamp.com/"),
   ("Discogs", "https://www.discogs.com/release/6336351-R-Zone-R-Zone-11"),
   ("YouTube", "https://www.youtube.com/watch?v=dA4yf7fZ5_o")]),
 ("2014", "Spatial Phase Inversion", "SDOU",
  "Bokhari Records, BK009, 12 inch",
  "Spatial Phase Inversion; Mystic Revelation of Science; Mystic Revelation of Science (Black Merlin's Extended Sword Mix)",
  [("Bandcamp", "https://bokharirecords.bandcamp.com/album/spatial-phase-inversion"),
   ("Discogs", "https://www.discogs.com/release/5667164-Scientific-Dreamz-Of-U-Spatial-Phase-Inversion"),
   ("YouTube", "https://www.youtube.com/watch?v=uvz0Krm9v4s")]),
 ("2014", "Visionz of an Abstract Plane", "SDOU",
  "Tabernacle Records, TABR026, 12 inch",
  "Monopole Vortex Field {Dirac Sea Re-Immersion}; Journey In2 the Light {Self-healing &amp; Re-birth}; Lost Trax Decay &amp; Bleed Mix",
  [("Discogs", "https://www.discogs.com/release/5636089-Scientific-Dreamz-Of-U-Visionz-Of-An-Abstract-Plane-"),
   ("YouTube", "https://www.youtube.com/watch?v=ulvnwAEaYJo")]),
]
# Tiles: (kind, id, title, caption, artist). kind: yt = YouTube video ID, bc = Bandcamp track ID, sc = SoundCloud URL.
TILES = [
 ("yt", "ulvnwAEaYJo", "Monopole Vortex Field {Dirac Sea Re-Immersion}", "Tabernacle Records, 2014", "SDOU"),
 ("bc", "1096609629", "West of Medway", "beam, 2025. Audio via Bandcamp", "Son of Kent"),
 ("yt", "dA4yf7fZ5_o", "R-Zone 11", "R-Zone, RZONE011, 2014", "SDOU"),
 ("sc", "https://soundcloud.com/platform/scientific-dreamz-of-u", "Boiler Room London", "DJ set, 2015. Audio via SoundCloud", "SDOU"),
 ("yt", "srzIjc5Fc3c", "New Dreamz of the Flesh", "Tabernacle Records, 2016", "SDOU"),
 ("yt", "pS8uWK7Nqr4", "Disintegration Rhythm", "Tabernacle Records, 2016", "SDOU"),
 ("yt", "hk65u_q1dJk", "Dreamz of a Psychic Europe", "Tabernacle Records, 2016", "SDOU"),
 ("yt", "zcoN6_qKxaU", "Levitation ~ Holography", "1080p, 2015", "SDOU"),
 ("yt", "uvz0Krm9v4s", "Spatial Phase Inversion", "Bokhari Records, 2014", "SDOU"),
 ("bc", "2748619946", "Mystic Revelation of Science", "Bokhari Records, 2014. Audio via Bandcamp", "SDOU"),
 ("yt", "S4JfZxxxC5Y", "Deep Belief Network (Neural Grid Optimization)", "SDOU", "SDOU"),
]
# Kestrel Explorations episodes featuring SDOU (not guest-hosted shows)
EPIS = [
 ("https://www.nts.live/shows/kestrel-explorations/episodes/kestrel-explorations-10th-april-2019", "10 April 2019", "SDOU"),
 ("https://www.nts.live/shows/kestrel-explorations/episodes/kestrel-explorations-13th-february-2019", "13 February 2019", "SDOU"),
]

def links_html(links):
    return "&ensp; ".join(f'<a href="{u}">{l}</a>' for l, u in links)

years_m = ""
for y in sorted({r[0] for r in REL}, reverse=True):
    items = ""
    for (yy, title, artist, label, tracks, links) in REL:
        if yy != y: continue
        items += f'''        <li>
          <span class="title">{title}</span>
          <p class="meta">{artist} <span class="journal">{label}</span></p>
          <p class="tracks">{tracks}</p>
          <p class="rel-links">{links_html(links)}</p>
        </li>
'''
    years_m += f'''
    <div class="pub-year">
      <h2>{y}</h2>
      <ol class="pubs">
{items}      </ol>
    </div>
'''

# Every tile is drawn as a small record label; the label colour follows the record label it came out on.
LABEL_TONE = {"Tabernacle": "gold", "Bokhari": "rust", "1080p": "blue", "R-Zone": "grey", "beam": "cream", "DJ set": "blue"}

def tile_html(kind, ident, t, m, artist):
    tone = next((v for k, v in LABEL_TONE.items() if m.startswith(k)), "cream")
    if kind == "yt":
        attr = f'data-id="{ident}"'
    elif kind == "bc":
        attr = f'data-bc="{ident}"'
    else:
        attr = f'data-sc="{ident}"'
    short = re.split(r"\s*[{(]", t)[0]
    btn = f'<button type="button" class="video-play disc-tile tone-{tone}" {attr} aria-label="Play {t}"><span class="cover-artist">{artist}</span><span class="cover-title">{short}</span></button>'
    return f'''      <figure class="video">
        {btn}
        <figcaption><span class="name">{t}</span><span class="topic">{m}</span></figcaption>
      </figure>'''
tiles = "\n".join(tile_html(*x) for x in TILES)
epis = "\n".join(f'      <li><a class="title" href="{u}">{d}</a><p class="meta">{w}</p></li>' for u, d, w in EPIS)

write("music.html", head("Tunes | Neuromorphic Metamaterials", "Music from the group: Jack Gartside's releases as SDOU and Son of Kent, mixes, and Kestrel Explorations on NTS Radio.")
 + header("music.html")
 + field("band", "tunes")
 + f'''
<main>
  <section class="block intro-split">
    <div>
      <p class="statement">As well as research we make music.</p>
      <div class="prose follow">
        <p>Here are some of Jack's releases, mixes, and &ldquo;Kestrel Explorations&rdquo; radio shows on NTS.</p>
        <p class="profiles">
          <a href="https://soundcloud.com/scientific-dreamz-of-u">SoundCloud</a>&ensp;
          <a href="https://www.discogs.com/search?q=Scientific+Dreamz+Of+U&amp;type=artist">Discogs</a>&ensp;
          <a href="https://www.nts.live/artists/15275-scientific-dreamz-of-u">NTS</a>&ensp;
          <a href="https://1080pcollection.bandcamp.com/album/the-dreamcode">Bandcamp</a>
        </p>
      </div>
    </div>
    <img class="artist-photo" src="assets/music/sdou.jpg" alt="Jack Gartside, as SDOU, in front of a graffiti wall">
  </section>

  <!-- Tiles: YouTube videos and Bandcamp/SoundCloud tracks. Edit TILES in the generator, or copy a <figure>. -->
  <section class="block" id="listen">
    <h2 class="section-title">Videos and tracks</h2>
    <div class="videos">
{tiles}
    </div>
  </section>

  <section class="block" id="mixes">
    <h2 class="section-title">Mixes</h2>
    <iframe class="sc-player" title="SDOU mixes on SoundCloud" loading="lazy" allow="autoplay" src="https://w.soundcloud.com/player/?url=https%3A//soundcloud.com/scientific-dreamz-of-u/sets/mixes&amp;color=%23c9a54e&amp;auto_play=false&amp;hide_related=true&amp;show_comments=false&amp;show_user=true&amp;show_reposts=false&amp;show_teaser=false&amp;visual=true"></iframe>
    <ol class="pubs mixes">
      <li><a class="title" href="https://soundcloud.com/platform/scientific-dreamz-of-u">Boiler Room London, 2015</a></li>
      <li><a class="title" href="https://soundcloud.com/scientific-dreamz-of-u/live-from-corkys">Live from Corky's</a></li>
      <li><a class="title" href="https://soundcloud.com/cxemcast/cxemcast-071-scientific-dreamz-of-u?in=scientific-dreamz-of-u/sets/mixes">Cxemcast 071</a></li>
      <li><a class="title" href="https://soundcloud.com/scientific-dreamz-of-u/sdou-4-hessle-rinse-fm?in=scientific-dreamz-of-u/sets/mixes">SDOU 4 Hessle, Rinse FM</a></li>
      <li><a class="title" href="https://soundcloud.com/scientific-dreamz-of-u/air-on-the-dirac-strings?in=scientific-dreamz-of-u/sets/mixes">Air on a Dirac String</a></li>
      <li><a class="title" href="https://soundcloud.com/zeezout/zeezout-podcast-096-scientifc-dreamz-of-u?in=scientific-dreamz-of-u/sets/mixes">Zeezout Podcast 096</a></li>
    </ol>
    <p class="rel-links"><a href="https://soundcloud.com/scientific-dreamz-of-u/sets/mixes">Full playlist on SoundCloud</a></p>
  </section>

  <!-- Releases: copy an <li> to add one; copy a .pub-year block for a new year. Newest first. -->
  <section class="block" id="releases">
    <h2 class="section-title">SDOU releases</h2>
{years_m}
  </section>

  <section class="block" id="son-of-kent">
    <h2 class="section-title">Son of Kent</h2>
    <div class="pub-year">
      <h2>2025</h2>
      <ol class="pubs">
        <li>
          <a class="title" href="https://beam-records.bandcamp.com/track/west-of-medway">West of Medway</a>
          <p class="meta">Son of Kent <span class="journal">beams vol. 1, beam, July 2025</span></p>
          <p class="rel-links"><a href="https://beam-records.bandcamp.com/track/west-of-medway">Bandcamp</a>&ensp; <a href="https://beam-records.bandcamp.com/album/beams-vol-1">Full compilation</a></p>
        </li>
      </ol>
    </div>
  </section>

  <section class="block" id="kestrel">
    <div class="theme-section" style="border-top:0;padding-top:0">
      <h2>Kestrel Explorations</h2>
      <div class="prose">
        <p>A monthly show on NTS Radio with Junior Loves, running from 2013, touching on dub, techno and more. Below are the SDOU shows.</p>
        <p><a href="https://www.nts.live/shows/kestrel-explorations">Full archive on NTS</a></p>
        <ol class="pubs episodes">
{epis}
        </ol>
      </div>
    </div>
  </section>
</main>
<script src="js/music.js?v={V}"></script>
''' + FOOT)

n = len(WARNINGS)
print(f"Built {len(MEMBERS)} team pages, {len(POSTS)} news posts, {len(NET)} collaborators, {len(P)} papers into _site/"
      + (f", with {n} warning{'s' if n != 1 else ''} (see above)." if n else "."))
