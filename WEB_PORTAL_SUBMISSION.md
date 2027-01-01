# Free Web Portal Upload Guide — Nebula: Beyond the Bubbles

Is game ko **$0 fee** ke saath web game portals par publish karne ka tareeqa:

## 1. Build Taiyar Karein
Apne computer par project folder kholein aur yeh command chalayein:

```bash
npm install
npm run build -- --base=./
```

Isse `dist/` folder ban jayega. `--base=./` isliye zaroori hai taake Itch.io / CrazyGames / Poki par saari images aur assets sahi load hon.

`dist/` folder ke andar ki saari files ko select karke **ZIP** banayein (e.g. `nebula-bubbles.zip`, root mein `index.html` hona chahiye).

---

## 2. Kahan Upload Karein (Zero Fee)

### A. CrazyGames (Recommended — Ads se earning)
- Developer portal: `https://developer.crazygames.com/`
- Free account banayein → **Submit a Game**
- `nebula-bubbles.zip` upload karein (HTML5 game)
- Title: `Nebula: Beyond the Bubbles`
- CrazyGames SDK reward/gameplay hooks pehle se `src/game/portalAds.ts` mein wired hain!

### B. Itch.io (Sabse aasan & instant live)
- Portal: `https://itch.io/developers`
- **Create new project** → Kind of project: **HTML**
- `nebula-bubbles.zip` upload karein aur **"This file will be played in the browser"** check karein
- Free game rakhein (optional tips/donations ON) ya paid price set karein

### C. Poki (High traffic, curated review)
- Portal: `https://developers.poki.com/`
- Game preview link / ZIP submit karein review ke liye
- Approval ke baad Poki ke real rewarded ads automatic revenue share dete hain (`src/game/portalAds.ts` mein Poki hook already included hai!)

---

## 3. Portal Subpath Note
Agar kisi portal par image paths root-relative dikhen, to upload se pehle `dist/src/assets/images/` verify kar lein (already `vite.config.ts` build ke waqt copy kar deta hai).
