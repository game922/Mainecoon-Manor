# Maine Coon Manor: deploy guide (GitHub + Cloudflare only)

## 1. Put it on GitHub
Create a repo, upload everything in this folder (keep the folder structure), commit.

## 2. Connect to Cloudflare Pages
Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git > pick the repo.
- Framework preset: None
- Build command: (leave empty)
- Build output directory: /   (just a slash, or leave blank)
Deploy. The `functions/` folder is picked up automatically as the site's backend.

## 3. Add storage (D1 + R2): needed for the admin, kittens, photos, reviews and live chat
1. Storage & databases > D1 > Create database (name it `maine-coon-manor`). Tables are created automatically.
2. Storage & databases > R2 > Create bucket (name it `maine-coon-photos`).
3. Your Pages project > Settings > Bindings (or Functions) > Add:
   - D1 database, variable name `DB` (exactly)
   - R2 bucket, variable name `IMAGES` (exactly)
   Add them for Production (and Preview if you use it).

## 4. Set the admin password
Pages project > Settings > Variables and Secrets > Add:
- `ADMIN_PASSWORD` = a long password of your choice (type: Secret)
Optional: `NTFY_TOPIC` = your own private ntfy topic name (if you skip it, the built-in topic `maine-coon-manor-d51cd04f36` is used).

Redeploy once (Deployments > Retry / push any commit). Then open `/admin/` and sign in.
The **Setup** tab in the admin shows a green tick for each connection that works.

## 5. Phone alerts for new chats
Install the free ntfy app, tap +, subscribe to your topic (default `maine-coon-manor-d51cd04f36`). Every new chat message sends an alert; tapping it opens `/admin/`.

## 6. Using the admin (`/admin/`)
- **Kittens:** Add a kitten, choose several photos at once (the first is the cover), set Available, Coming soon, Reserved, Went home or Hidden, and press Save. It is live straight away.
- **Reviews:** add a family's story with a photo. Edit or delete any time.
- **Chat:** read and reply to visitors. Keep the tab open to see new messages every few seconds.
- **Contact info:** add phone, WhatsApp, email, Instagram, location and hours when you are ready. They appear automatically on the Contact page, footer and kitten pages. Leave a box empty to hide it.

## Folder layout
- `index.html`, `about.html`, `process.html`, `faq.html`, `reviews.html`, `contact.html`, `404.html`: the public site
- `kittens/index.html`: all kittens with filters. `kitten/index.html`: one kitten's page (`/kitten/?id=N`)
- `admin/index.html`: the admin page
- `assets/css`, `assets/js`, `assets/img`: styles, scripts, images
- `functions/api/[[path]].js`: the whole backend (login, kittens, reviews, photos, chat, contact info)
- `_headers`: security and caching headers


## Site photos
Open /admin, go to "Contact info", then "Site photos". You can replace the homepage hero, the 3 story pictures, the 3 "Meet Lucy" cards and the About photo with real photos. Upload one clear, well-lit photo of a Maine Coon facing the camera (plain or softly blurred background works best), press Save, and the homepage particles are rebuilt from your photo. Remove it to go back to the built-in portrait.

### Interactive 3D Maine Coon hero
The homepage loads three rigged GLB Maine Coon models with independent idle animation, cursor attention and tap/click reactions on WebGL-capable devices (WebGL2 or legacy WebGL1). The models are by vinish.dev under CC BY 4.0 (attribution is shown in the homepage footer). The photographic hero remains visible as a graceful fallback on devices without WebGL support. The Cloudflare `_headers` policy explicitly permits the blob connections used by embedded GLB textures.

### Interactive kitten feature
The homepage includes a three-kitten interaction section using the supplied kitten photograph. The cards reveal as visitors scroll into view, respond to pointer movement on desktop, and play a short image reaction when tapped or activated by keyboard. The feature respects reduced-motion preferences and does not alter the admin, inventory, reviews, chat, or particle portrait systems.
