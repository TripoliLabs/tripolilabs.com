# tripolilabs.com

The website of [TripoliLabs](https://github.com/TripoliLabs), an open source
community in Tripoli, Lebanon.

The page is our logo at full size. It opens inside the logo's orange dot, which
shrinks onto the old city. Around it stand all 29,603 buildings in and around
Tripoli, one dot each, in their real places and at their real relative heights.
At the end the same dots fold into the TripoliLabs mark.

## Run it

You need Node.js 22.23 or newer and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev        # http://localhost:4321, Arabic at /ar/
pnpm build      # writes dist/, plain static files
pnpm check      # type check
```

Every push to `main` goes live on [tripolilabs.com](https://tripolilabs.com)
about a minute later. Other branches get their own preview address.

## Where things are

| Path | What it is |
|------|------------|
| `src/i18n/en.ts`, `src/i18n/ar.ts` | Every word on the site. Both files have the same keys, and the type check fails if one is missing. |
| `src/components/Page.astro` | The page, shared by both languages. |
| `src/styles/site.css` | All styles. |
| `src/scripts/scenes.ts` | The camera and the look of the city at each step of the page. Change the numbers here to move the camera. |
| `src/scripts/city.ts` | Draws the city in plain WebGL 2, with no library. |
| `src/scripts/main.ts` | Scrolling, the pointer, and the sensor box that comes apart. |
| `public/city.bin` | The buildings and the shape of the mark, written by `scripts/build_city.py`. |
| `public/node/` | 40 renders of the sensor box in two sizes, from the [Atrigrid](https://github.com/TripoliLabs/atrigrid) dashboard. |
| `public/projects/` | Each project's logo, and Tripoli seen from space for [Eye in orbit](https://github.com/TripoliLabs/eye-in-orbit). |
| `scripts/shots.mjs` | Takes pictures of both versions at every screen size: run `pnpm build && pnpm preview`, then `pnpm shots still`, `moving` or `rest`. `pnpm shots read` measures the contrast behind every line of text. |

When the box changes in Atrigrid, run `python3 scripts/import_node.py` to copy the
new renders.

`scripts/build_city.py` needs a copy of Atrigrid and the TripoliLabs branding
folder. You only need it if the map data or the logo changes.

## Two versions

- **Moving:** one city behind the whole page, and scrolling moves the camera.
  On phones and tablets the city is drawn once, as pictures, and the browser's own
  scrolling moves them. Drawing it again at every step was too slow there. In
  `main.ts` and `site.css` this is called `flow`. Browsers without scroll-driven
  animations get the still version.
- **Still:** nothing moves. Each scene is drawn once, as a picture in its own section.

The page starts with whichever the visitor's device asks for, and the switch at
the top changes it. Without WebGL or JavaScript the page is still complete, on
flat colour.

## Messages from the website

People can propose a project, ask, report a problem, offer a roof or balcony, or take
on a task without a GitHub account. The questions are in `src/i18n/forms.ts`, the
pages in `src/pages/[...lang]/[page].astro`, and Cloudflare runs the code in `functions/`.

| From the page | Becomes an issue in |
| --- | --- |
| Propose, ask, report | [`community`](https://github.com/TripoliLabs/community), which is public. The sender gets a page here that shows the answers. |
| Offer a spot, help with a task, and all contact details | `inbox`, which only the team can see. |

Both go on the organisation's board. When a message belongs to one project, move it
there with GitHub's *Transfer issue*. The tasks page lists the open issues of every
public repository; the label `good first issue` puts one at the top.

The site writes as a GitHub App. `node scripts/connect-github.mjs` sets it up, once.
`pnpm build && node scripts/test-forms.mjs` tests all of it against a stand-in for GitHub.

## The forms of Eye in orbit

People sign up for [Eye in orbit](https://eye.tripolilabs.com)'s alerts on that site, and
`functions/api/alerts.ts` here does the work, because that site is only files. It emails a
link, and the address joins the list once its owner presses the button behind it.
[Resend](https://resend.com) keeps the list and sends the alerts; nothing is stored here.

`functions/api/help.ts` answers the other form there: an offer to help pay for a sharper
picture goes to hello@tripolilabs.com, and pressing Reply writes to the person.

It needs the secret `RESEND_API_KEY` (full access) in Cloudflare. Without it, both
forms say it isn't working. `node scripts/test-alerts.mjs` tests it against a stand-in for Resend.

## Licence

The code is under [AGPL-3.0](LICENSE). The data has its own terms:

- Building outlines: [GlobalBuildingAtlas](https://github.com/zhu-xlab/GlobalBuildingAtlas), ODbL, with data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- Building heights: GlobalBuildingAtlas, **CC BY-NC 4.0, so `public/city.bin` may not be used commercially**.
- Islands: © OpenStreetMap contributors, ODbL.
- City outline in the logo: adapted from the CDR cadastre map via [UN OCHA COD-AB](https://data.humdata.org/dataset/cod-ab-lbn), CC BY-IGO.
- Typeface: Readex Pro, SIL Open Font License 1.1.

The TripoliLabs name and logo identify this community. Please don't use them for
something else.
