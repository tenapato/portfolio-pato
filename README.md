# Patricio Tena's portfolio

A Next.js portfolio with a dark navy palette, mint accents, monospace details, and a Git-inspired career timeline.

## Development

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. For a production build, run `npm run build`, then `npm start`.

## Updating content

- `src/pages/index.tsx` contains the introduction, about section, and contact details.
- `src/data/projects.ts` contains the project list, categories, technologies, and links. Filter counts update from this data. Projects with an app and a panel can supply two labeled entries in `previews` so both screenshots appear on the same card.
- Each project's `externalLinks` list supports separate links for its app, panel, website, or package alongside its GitHub source link.
- `src/components/work-history-github-branches.tsx` contains work history. Role dates are retained from the previous portfolio; update them when employment changes.
- `public/projects/` contains authentic app screenshots, project-owned assets, and captures of repository usage documentation. `project-images.json` records their sources. Portrait app previews, project logos, and usage snippets retain their full aspect ratio. Generated concept covers are not used.
- `src/styles/globals.css` contains the palette, layout, responsive rules, and reduced-motion styles.
- `src/lib/terminal-background.ts` types shell commands and syntax-colored code, then scrolls completed lines away. It redraws at a capped frame rate, keeps cursor illumination, and pauses while the page is hidden. The pause control freezes the stream; reduced-motion preferences disable animation. The decorative canvas never captures pointer events.
- `src/lib/subtle-glitch.ts` adds a short horizontal glitch to one visible project card or the About portrait every 15–25 seconds. It skips hovered and keyboard-focused targets and open image previews. Decorative copies are inert and removed after each burst. The shared animation control, reduced-motion preference, and hidden tabs pause the effect.

To show a resume link, set `NEXT_PUBLIC_CV_LINK` to the public document URL before building. See `.env.example`. Without a URL, the link is hidden. Contact links open an email draft to `tenapatricio@gmail.com`.

## Project references

Costco Mascotas / Cody describes the pet-insurance redesign and purchase platform. Its description and technology tags are based on `cody/costco-mascotas/README.md` and `package.json`; its preview reuses that project's `public/social-preview.png` artwork. The source is private, and the card has no external link until a public project URL is confirmed.

The Kasane description is based on its public [README](https://github.com/tenapato/kasane-mcp); Settlr uses its private project documentation. Existing project and career descriptions were edited from the previous portfolio. The Username Generator links use the repository and package's actual underscore spelling.

Settlr's iOS preview is a native simulator capture of its current Analysis screen, using sample financial data in an isolated capture build. The description includes Soroban's chat-based transaction entry and financial analysis, verified against the iOS and web implementations.

Build Hub, BKR, PostulaT, and Litho-Graphic use descriptions and technology tags verified against their project documentation and package manifests. Their cards, along with Settlr, display a private-source label and omit repository links.

## Verification

Run `npm run build` for the production build and TypeScript checks. Before publishing visual or interaction changes, check:

- The page fits mobile, tablet, and desktop widths, including 320px.
- Project filters show the appropriate cards and expose their selected state.
- Mobile navigation closes after a selection or Escape; Escape returns focus to the toggle.
- Project images load, internal links reach their sections, and external links open the intended projects.
- Keyboard focus remains visible, and reduced-motion preferences disable smooth scrolling.
