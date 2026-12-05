# StormGames

A static browser gaming website: plain HTML, CSS and JavaScript, no backend, no database and no paid services. It is built for **GitHub Pages** and the custom domain **stormgames.net**.

You manage everything through one file, `games.json`, plus folders. A build script turns that into the final website, including a real page for every game (for example `stormgames.net/slope/`).

> **Only add games you have the right to host or embed.** Use your own games, games with a license that allows hosting, or official embed links from the game's owner or distribution platform.

---

## Contents

1. [How it works](#how-it-works)
2. [Run it locally](#run-it-locally)
3. [Add a local game](#add-a-local-html5-game)
4. [Add an external game](#add-an-external-game)
5. [Thumbnails](#thumbnails)
6. [Game fields](#game-fields)
7. [Trending, popularity, disabling games](#trending-popularity-and-disabling)
8. [Deploy to GitHub Pages](#deploy-to-github-pages)
9. [Connect stormgames.net](#connect-stormgamesnet)
10. [Advertising](#advertising-later)
11. [Project structure](#project-structure)
12. [Troubleshooting](#troubleshooting)

---

## How it works

- `games.json` lists the categories and the games.
- `npm run build` checks `games.json`, then writes the finished website to `dist/`:
  - `dist/index.html` (home page) and `dist/404.html`
  - `dist/<game-id>/index.html` for every **enabled** game
  - a public `dist/games.json` with enabled games only
  - your assets, plus the folders of enabled local games
- GitHub Actions does this automatically on every push and publishes `dist/`.

`dist/` is build output. It is in `.gitignore` and is never committed.

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer (20+ recommended). There is nothing to install.

```bash
npm run dev
```

Open <http://localhost:8080>. The site rebuilds when you change `games.json`, CSS, JS or game files. Reload the browser to see changes.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run validate` | Checks `games.json` and lists every problem |
| `npm run build` | Builds the site into `dist/` |
| `npm run build:ci` | Same, and also checks whether external games allow embedding (needs internet) |
| `npm test` | Runs the build tests against temporary test games |

## Add a local HTML5 game

1. Create a folder in `games/` named after the game and put the game's files in it. The entry file is usually `index.html`:

   ```
   games/
   └── space-runner/
       ├── index.html
       └── ...
   ```

2. Add a thumbnail (see [Thumbnails](#thumbnails)).
3. Add an entry to the `"games"` list in `games.json`:

   ```json
   {
     "id": "space-runner",
     "name": "Space Runner",
     "description": "Dodge asteroids and collect fuel cells as you race through space.",
     "instructions": "Use the arrow keys or A and D to steer. Press Space to boost.",
     "category": "Arcade",
     "thumbnail": "/assets/images/space-runner.webp",
     "source": "local",
     "gamePath": "/games/space-runner/index.html",
     "enabled": true,
     "trending": false,
     "popularity": 60
   }
   ```

4. Run `npm run validate`, then `npm run dev` and open <http://localhost:8080/space-runner/>.

Notes:

- Games must work when served from a folder. Use relative paths inside the game (`./sprites/ship.png`), not paths that start with `/`.
- The game's URL comes from its `id`: `id: "space-runner"` becomes `stormgames.net/space-runner/`. Use lowercase letters, numbers and hyphens only.

## Add an external game

For a game hosted by someone else, use `"source": "external"` and `embedUrl` instead of `gamePath`:

```json
{
  "id": "example-external",
  "name": "Example External",
  "description": "A game hosted on another site.",
  "instructions": "Use your mouse to play.",
  "category": "Puzzle",
  "thumbnail": "/assets/images/example-external.webp",
  "source": "external",
  "embedUrl": "https://games.example.com/embed/example/",
  "enabled": true,
  "trending": false,
  "popularity": 40
}
```

- `embedUrl` must be `https://`.
- Some sites refuse to be shown inside other websites. A browser cannot reliably detect that, so the deploy build checks the site's headers (`npm run build:ci`, which GitHub Actions runs). If the site refuses, visitors see a clear message with an **Open in new tab** button instead of an empty box. Every external game also has a small "Open in new tab" link under the player.

## Thumbnails

- Put images in `assets/images/` and reference them as `"/assets/images/name.webp"`. You can also use an `https://` image URL.
- Use about **4:3** images (for example 400×300 or 800×600). They are cropped to fit, so keep the important part in the middle. WebP keeps files small.
- Thumbnails load lazily. If `thumbnail` is empty, the file is missing or the image fails to load, the StormGames placeholder (`assets/images/placeholder.svg`) is shown.

## Game fields

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Unique. Lowercase letters, numbers, hyphens. Becomes the URL. |
| `name` | yes | Title shown on cards and the game page |
| `description` | yes | Shown under the player. Line breaks (`\n`) are kept. |
| `instructions` | yes | Controls, shown under the player |
| `category` | yes | Must be one of the names in `"categories"` |
| `thumbnail` | no | See above. Empty means placeholder. |
| `source` | yes | `"local"` or `"external"` |
| `gamePath` | local | Starts with `/games/`, ends in `.html` |
| `embedUrl` | external | `https://` URL |
| `enabled` | yes | `false` hides the game everywhere |
| `trending` | yes | `true` puts it in Trending |
| `popularity` | yes | Number from 0 to 100. Higher shows first in Popular. |
| `new` | no | `true` shows a "New" label |
| `aspectRatio` | no | Player shape such as `"4:3"` or `"9:16"`. Default `"16:9"`. |

To add or rename categories, edit the `"categories"` list at the top of `games.json`. Each game's `category` must match one of them exactly.

## Trending, popularity and disabling

- **Trending:** set `"trending": true`. The game appears in the Trending row and gets a purple "Trending" label.
- **Popularity:** change `"popularity"` (0–100). The Popular row and "Most popular" sorting use it.
- **Disable a game:** set `"enabled": false`. It disappears from the home page, search, categories, favorites lists and related games. Its page is not generated (so the address shows the 404 page) and its files are not published. Your files and entry stay in the repository, so you can enable it again later.

## Deploy to GitHub Pages

1. Create a **public** repository on GitHub (free).
2. Upload everything from this project (the contents of the `StormGames` folder), including the hidden `.github` folder. With Git:

   ```bash
   git init
   git add .
   git commit -m "StormGames"
   git branch -M main
   git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
   git push -u origin main
   ```

   (On github.com you can also use **Add file → Upload files** and drag everything in.)
3. In the repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Open the **Actions** tab. The *Deploy StormGames* workflow runs on every push to `main` (you can also start it with **Run workflow**). When it is green, the site is live.

The workflow: checks out the code → validates `games.json` → builds `dist/` (including all game pages) → deploys it. If `games.json` has an error, the workflow stops and the live site stays unchanged. Open the failed run to read what to fix.

## Connect stormgames.net

1. In **Settings → Pages → Custom domain**, enter `stormgames.net` and save.
2. At your domain registrar, add DNS records:

   | Type | Name | Value |
   | --- | --- | --- |
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | CNAME | `www` | `YOUR-USER.github.io` |

   (Optional IPv6 `AAAA` records for `@`: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`.)
3. DNS can take from a few minutes to a day. When GitHub shows the domain as verified, tick **Enforce HTTPS**.

The `CNAME` file in this project contains `stormgames.net`, and the build copies it into `dist/`, so it is never lost on deploy. With GitHub Actions deployment the domain you set in Settings → Pages is what counts; the file keeps the repository and settings consistent.

**Using a different domain?** Change it in two places: `CNAME` and `"domain"` in `site.config.json`. The build warns if they differ.

## Analytics (Cloudflare Web Analytics)

Free, cookieless, and it needs no changes to your DNS.

1. Sign in at <https://dash.cloudflare.com> (free account), open **Analytics & Logs → Web Analytics** and choose **Add a site**.
2. Enter the hostname `stormgames.net`. Cloudflare shows a JavaScript snippet containing a `token` (32 letters and numbers). Copy only the token.
3. Put it in `site.config.json`:

   ```json
   "analytics": { "cloudflareToken": "your-32-character-token" }
   ```
4. Push to GitHub. The build adds the script and the matching security-policy entries to every page, and the footer text updates automatically. Leave the token empty to turn analytics off.
5. Data shows up in the Cloudflare dashboard within a few minutes. It covers visits, pageviews, top pages (which includes your game pages), referrers, countries and page speed.

Notes: ad blockers block this script, so real traffic is somewhat higher than shown. It does not track custom events such as "game started". Under GDPR you should still mention analytics in your privacy policy.

## Advertising (later)

No ad provider is included. Ad areas are prepared in `site.config.json`:

```json
"ads": {
  "enabled": false,
  "preview": false,
  "left":  { "enabled": true, "width": 160, "html": "" },
  "right": { "enabled": true, "width": 160, "html": "" },
  "below": { "enabled": true, "html": "" }
}
```

- While `enabled` is `false`, **no ad elements exist in the pages at all**: no gaps, nothing hidden.
- Set `enabled` to `true` and paste the provider's code into `html`. Slots with empty `html` are skipped.
- `left` and `right` show beside the player on screens 1200px and wider. `below` shows under the player on narrower screens.
- `preview: true` draws dashed placeholder boxes so you can check the layout without any ad code.
- Pages use a Content-Security-Policy that blocks outside scripts. To allow a provider, add its hosts to `csp` in `site.config.json` (for example `"extraScriptSrc": ["https://ads.example.com"]`, and `"'unsafe-inline'"` if the provider's snippet needs it).

## Project structure

```
StormGames/
├── index.html              home page template
├── 404.html                not-found page template
├── CNAME                   custom domain
├── games.json              categories and games (you edit this)
├── site.config.json        site name, domain, analytics, ads, security policy
├── package.json
├── assets/
│   ├── css/                main.css, home.css, game.css
│   ├── js/                 app, games, router, player, storage, ui, boot
│   ├── images/             placeholder + your thumbnails
│   └── icons/              logo and favicon
├── games/                  your local games, one folder each
├── templates/game-page.html  template used for every game page
├── scripts/                validate, generate, dev server, tests
├── .github/workflows/deploy.yml
└── dist/                   build output (not committed)
```

## Good to know

- **Favorites and recently played** are stored in the visitor's browser (`localStorage`). No accounts and no cookies. The last five unique games are kept as "recently played".
- **Player security:** games run in a sandboxed iframe that allows scripts, forms and pointer lock, but not popups or navigating the page away. Local games share your site's origin so they can save progress; only add local games you trust.
- **Fullscreen** uses the browser's Fullscreen API on the player only (press **F** or the button; **Esc** exits). Browsers that don't support it for elements, such as iPhone Safari, get a full-window player with an exit button.
- **Reduced animations** is in the sidebar under Settings. It also follows the visitor's system "reduce motion" setting.
- Keyboard: **/** focuses search, **F** toggles fullscreen when the page (not the game) has focus.

## Troubleshooting

- **Build fails with "games.json has N errors":** run `npm run validate`; each line says what to fix.
- **A game page shows "files weren't found":** check `gamePath` matches the real file, including capitalization (GitHub Pages is case-sensitive).
- **Game loads but looks blank:** the game probably uses absolute paths (`/img/a.png`). Change them to relative ones.
- **A page shows 404 after you added a game:** make sure `"enabled": true` and the Actions run finished.
