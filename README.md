# ROHI

**Ray Of Hope International** — One Platform. Every Language. One Purpose.

ROHI is a church presentation app for Nepali, Romanized Nepali and English worship songs and the Bible.
Open the website, build the Sunday Playlist, and show lyrics and verses on the audience screen, a stage
display and a livestream output, with moving backgrounds, lower thirds, timers and Voice (say a verse and
ROHI shows it).

Everything you add is kept in your own browser on your own computer. Nothing is sent to a server.

## Using it

1. Open the website in Chrome or Edge on the presentation computer.
2. **Screens → Audience → Full screen** puts the audience screen on the projector.
3. **Bible → 🎤 Voice** listens for verses. In **▾** choose *Browser speech* (Chrome or Edge, needs internet)
   or *On this computer* (private, any browser; the speech model downloads once, about 240 MB).

Phone remotes work with the ROHI app for Windows and Mac, over Wi-Fi.

## Safety

- The site runs only its own scripts (a strict Content-Security-Policy), cannot be shown inside another
  website, and asks only for the microphone (Voice).
- There are no accounts, passwords or keys, and no server that stores anything.
- Whoever controls the GitHub account that publishes this site controls the site: keep two-factor sign-in on.
- GitHub Pages publishes the site from the `main` branch, root folder, through the workflow in `.github/workflows/pages.yml`.

## Licences

- Bible texts: Nepali Unlocked Literal Bible © 2019 Door43 World Missions Community, CC BY-SA 4.0;
  Hindi Indian Revised Version © 2017–2019 Bridge Connectivity Solutions, CC BY-SA 4.0;
  Biblica® Open Hindi Contemporary Version © 1978, 2009, 2016, 2019 Biblica, Inc., CC BY-SA 4.0;
  King James Version and World English Bible, public domain.
- Fonts: Inter, Noto Sans Devanagari and Source Serif 4, SIL Open Font License (see `vendor/fonts`).
- PDF.js (Apache-2.0), transformers.js (Apache-2.0) and ONNX Runtime Web (MIT), licences in `vendor/`.
- Speech models (Whisper, MIT) are downloaded from Hugging Face when *On this computer* is first used.
