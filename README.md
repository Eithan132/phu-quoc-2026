# 富国岛家庭游攻略 · Phu Quoc 2026 Family Travel Guide

Mobile-first static travel guide for our 11-person family trip to Phu Quoc (Dec 18–21, 2026), built with pure HTML, CSS, and vanilla JavaScript. Defaults to **简体中文** with an instant **中文 / EN** language toggle, senior-friendly `A+` large-text mode, offline-ready relative paths, local compressed photos, and `localStorage` persistence for the KK2TRIP cash tracker, currency converter rate, and packing checklist.

---

## Publish to GitHub Pages (`main` / `root`)

Run these commands inside the project folder (`phu-quoc-2026`):

```bash
git init
git add .
git commit -m "Publish Phu Quoc 2026 family travel guide"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

Then enable GitHub Pages in your repository:

1. Open your repository on GitHub and click **Settings**.
2. In the left sidebar, select **Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Under **Branch**, select **`main`** and folder **`/ (root)`**, then click **Save**.
5. Wait ~1–2 minutes and refresh the Pages section to copy your live `https://<your-username>.github.io/<your-repo-name>/` URL to share in WhatsApp.

> Because `.nojekyll` is included and all assets use relative paths (`./assets/...`, `./images/...`), the site works cleanly under any GitHub Pages repository subpath.
