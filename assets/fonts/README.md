# Self-hosted fonts

No CDN at runtime (see ARCHITECTURE.md).

| Family | Files | License |
|--------|-------|---------|
| Public Sans | Regular, Italic, SemiBold, Bold | SIL OFL 1.1 (`OFL-PublicSans.txt`) |
| Source Serif 4 | Regular, Semibold, Bold | SIL OFL 1.1 (`OFL-SourceSerif.txt`) |
| Source Serif 4 Display | Regular, Semibold, Bold | same OFL |
| Geist | Variable, latin (`Geist[wght].woff2`) | SIL OFL 1.1 (`OFL-Geist.txt`) |
| Geist Mono | Variable, latin (`GeistMono[wght].woff2`) | same OFL (`OFL-Geist.txt`) |
| Unbounded | Light 300, ExtraBold 800, latin | SIL OFL 1.1 (`OFL-Unbounded.txt`) |

Sources: [uswds/public-sans](https://github.com/uswds/public-sans), [adobe-fonts/source-serif](https://github.com/adobe-fonts/source-serif).

Geist and Geist Mono: [vercel/geist-font](https://github.com/vercel/geist-font) (SIL OFL 1.1). License also at [OFL.txt](https://github.com/vercel/geist-font/blob/main/OFL.txt) and [vercel.com/font](https://vercel.com/font). The files in this folder are the official variable fonts, subset to latin with fontTools.

Unbounded: [googlefonts/unbounded](https://github.com/googlefonts/unbounded) and [google/fonts ofl/unbounded](https://github.com/google/fonts/tree/main/ofl/unbounded) (SIL OFL 1.1). License also at [OFL.txt](https://github.com/google/fonts/blob/main/ofl/unbounded/OFL.txt). Light and ExtraBold are instances of the official variable font, subset to latin.

Deck pages load Geist, Geist Mono, and Unbounded from `shared/presentation.css` only. `shared/styles.css` does not reference them.
