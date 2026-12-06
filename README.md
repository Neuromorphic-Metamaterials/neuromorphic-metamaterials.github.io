# Neuromorphic Metamaterials group website

**Everything here can be edited in your web browser. No software, no code.**
You change a small text file, press **Commit changes**, and the website updates itself about a minute later.

You need a GitHub account with access to this repository. If you can't see a pencil icon when you open a file, ask Jack to add you.

---

## Update your own page

1. Open the **[team](team/)** folder, then your folder (e.g. `team/max-roxburgh`).
2. Click **`profile.md`**, then the **pencil icon** (top right).
3. Change what you like. The file explains itself: your details at the top, then your page written as normal text.
4. Press **Commit changes** (green button), then **Commit changes** again.

**New photo?** In your folder: **Add file → Upload files**, drop the photo in, commit.
Call it `photo.jpg`, or write its name on the `photo:` line. Any size or shape is fine; the website resizes it.

**Your papers** appear on your page automatically, from the publication list, by matching the `paper_name:` line in your profile (e.g. `A. Smith`).

## Add a news post

1. Open the **[news](news/)** folder.
2. **Add file → Create new file**.
3. Name it with the date and a few words, e.g. `2027-01-31-paper-in-nature-physics.md`
4. Paste this, then fill it in:

```
---
title: Our paper is out in Nature Physics
date: 2027-01-31
author: Your Name
---
Write the post here. A blank line starts a new paragraph.

[Read the paper](https://doi.org/10.xxxx/xxxxx)
```

5. **Commit changes**. Done.

Pictures: upload them to `news/images/`, then add a line like `![A caption](images/your-picture.jpg)` to the post.
Not ready yet? Add `draft: yes` under the date and it stays hidden.
To change or remove a post later, open its file and edit it, or use the **⋯** menu → **Delete file**.

## A new group member

1. Open the **[team](team/)** folder and **Add file → Create new file**.
2. Name it `firstname-lastname/profile.md` (typing the `/` makes the folder).
3. Copy in everything from [`team/_new-member/profile.md`](team/_new-member/profile.md), fill it in, commit.
4. Upload their photo into the new folder.

Master's and project students: `role: Master's student` puts them in their own section.
When someone leaves, change their `role:` to `Former member` and they move to "Past members".

## Other things you can edit

| What | Where |
|---|---|
| Publication list (also feeds everyone's pages) | [`publications/papers.md`](publications/papers.md) |
| Collaborators on the network page | [`network/collaborators.md`](network/collaborators.md), photos in [`network/photos/`](network/photos/) |

---

## Did it work?

Open the **Actions** tab at the top of this page.
A green tick means your change is live. A red cross means the site could not be published: click it to see why, or ask Jack.
A yellow warning means it **was** published but something in your file needs a look (for example a missing photo); click it for a plain-English note saying which file and what to fix.

## For whoever looks after the site

- Text files that people edit: `team/`, `news/`, `network/`, `publications/`.
- Design (styles, scripts, fonts, images): `site/`.
- Page layouts and the fixed text of the main pages (home, research, join, funding, tunes): `build/build.py`.
- The generator is plain Python 3 (Pillow is optional, for resizing photos). To preview locally:

```
python3 build/build.py
python3 -m http.server -d _site 8000      # then open http://localhost:8000
```

- `build/tools/` regenerates the contour field and the divider artwork (needs numpy, scipy, scikit-image). Rarely needed.
- One-time setup on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
- The publishing recipe is `.github/workflows/site.yml`. Folders whose names start with a dot are hidden on Mac and Windows and are skipped by GitHub's drag-and-drop upload, so if that file is missing on GitHub, make it with **Add file → Create new file**, type the name `.github/workflows/site.yml`, and paste in the contents.
- The news page has a feed at `news/feed.xml`. A feed reader, or a small bot that posts new entries to Bluesky, can watch it.
