# Third-party UI libraries copied into Dropimus

28 Dec 2026. Victor approved processing and copying free/open library files.
Paid and proprietary Pro material was excluded. This file is the attribution
and licence manifest for the copied code and asset now used in the buyer
dashboard. Local only until Victor approves push and deploy.

## 1. HorizonX Plasma Orb

- Source: https://horizonx.so/r/plasma-orb.json
- Product page: https://horizonx.so/tools/plasma-orb
- Copied files:
  - `src/vendor/horizonx/plasma-orb.tsx`
  - `src/vendor/horizonx/plasma-orb.engine.js`
  - `src/vendor/horizonx/plasma-orb.engine.d.ts`
- Use: lazy-loaded operator status instrument in the dashboard dossier.
  Brand adaptation is through public props only: Dropimus black, ultramarine
  and acid citron, balanced detail, non-interactive, paused unless the
  backend operator state is truthfully working.
- Licence: HorizonX Drops License 1.0. Commercial end-product use, copying
  and modification are allowed. Redistribution as a library, kit, registry or
  template pack is not allowed. Licence notice in the engine banner is kept.
  Attribution is appreciated, not required, and is recorded here.
- Excluded: HorizonX subscription dashboard components, gradient cards and
  all paid catalogue material.

## 2. AffectUI GridBackground and Decision Inbox language

- Source repository: https://github.com/flohoeller/affectui
- Snapshot commit: `3106265ae4c56d82969c841916c1c7d53015d8c2`
- Copied/adapted:
  - `motion/grid-background.tsx` into `src/library-components.tsx` and
    `src/vendor-libraries.css`
  - Decision Inbox ease, hairline shadow and action language into the
    server-gated dashboard decision card
- Brand adaptation: ultramarine grid lines, slower drift, dashboard layer,
  no fake answered state. Approval still waits for server confirmation.
- Licence: MIT License, Copyright (c) 2026 Florian Höller (adfects).
- Excluded: AffectUI Pro items, including the Pro Approval Card source.

## 3. Arc UI MetricCard

- Source repository: https://github.com/kuratlielia/uiarc
- Snapshot commit: `eea44b979c281e5092a2ec08806611d0baf63fbf`
- Copied/adapted:
  - `registry/components/metric-card/metric-card.tsx` anatomy
  - `registry/components/metric-card/metric-card.module.css` surface, top row,
    label, context and tabular value rules, with Dropimus tokens
- Use: Approvals, Batches and Evidence summary cards. Motion dependency was
  not copied; real values remain readable and BoardUI count-up handles change.
- Licence: MIT License, Copyright (c) 2026 Elia Kuratli.
- Excluded: Arc UI Pro source and token-gated material.

## 4. BoardUI useCountUp and footer stat band

- Source repository: https://github.com/BoardUI/boardui
- Snapshot commit: `8190cb4318307e7c3ed193e2a6bc6c18fcc73517`
- Copied/adapted:
  - `hooks/use-count-up.ts` into `src/library-components.tsx`, with a reduced
    motion jump to the real value
  - Footer stat-card inner band idea from
    `components/application/dashboard/stat-cards.tsx`
- Use: summary values roll only when the real record count changes. Footer
  bands carry real approval, batch and evidence micro-visuals.
- Licence: MIT License, Copyright (c) 2026 Mertcan Dundar Esmergul (BoardUI).
- Excluded: BoardUI Pro templates, Pro components and demo metric data.

## 5. Bencho StackedBars

- Source repository: https://github.com/cabralorenzo/bencho
- Snapshot commit: `53e336cf19234bfd145efec7172b885182e14640`
- Copied/adapted:
  - `blocks/stacked-bars/StackedBars.tsx` stacked-column, active ring,
    tooltip and segment language
  - `blocks/stacked-bars/StackedBars.css` segment, ring, tooltip and
    transition rules, rewritten without framer-motion
- Use: Record mix in the dossier. Columns are real Batches, Evidence and
  Activity counts, segmented by real waiting/decided and linked/record state.
  No demo traffic data was copied.
- Licence: MIT License, Copyright (c) 2026 Lorenzo Cabra. Bencho name, goat
  mark and photographs are not covered and were not used.
- Excluded: Bencho Pro blocks, including Edge Light source.

## 6. Grainient BlueRays 01

- Source page: https://grainient.supply/backgrounds/bluerays-01
- Freebies page: https://grainient.supply/freebies
- Asset path: `public/vendor/grainient-bluerays-01.svg` (flat exact-palette ray geometry for UI generally; prior clean Grainient background restored only inside hero record card at Victor direction, as grainient-bluerays-prior.svg)
- Use: modified by crop, blend and Dropimus black/ultramarine/citron overlays
  inside the dossier identity plate only.
- Licence: Grainient proprietary Freebies licence. Personal and commercial
  project use and modification are allowed. Independent redistribution,
  resale or sharing as a competing asset service is not allowed.
- Guardrail: do not publish this asset as a standalone downloadable file or
  asset pack. It ships only as part of the Dropimus product surface.
- Excluded: all paid Grainient collections and Pro assets.

## 7. Transitions.dev free transitions

- Source repository: https://github.com/Jakubantalik/transitions.dev
- Snapshot commit: `cc33d357f8b58122b30d722fd08468a16ca30716`
- Copied:
  - Button press and hover CSS
  - Panel reveal CSS, adapted to a one-time mount reveal
  - List row enter and exit flash CSS
- The required Transitions.dev comments are kept beside the copied CSS in
  `src/vendor-libraries.css`.
- Licence: Transitions.dev License, Copyright (c) 2026 Jakub Antalik /
  Transitions.dev. Free transitions may be copied, modified and shipped in
  unlimited personal and commercial projects. The library itself may not be
  redistributed as a competing kit.
- Excluded: 15 Pro transitions and paid Agent features.

## MIT notice

The MIT-licensed AffectUI, Arc UI, BoardUI and Bencho material above is
provided under the MIT License. Copyright notices for each author are kept
in this manifest and in code headers where the copied material lives.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files, to deal in the Software
without restriction, including without limitation the rights to use, copy,
modify, merge, publish, distribute, sublicense, and/or sell copies of the
Software, and to permit persons to whom the Software is furnished to do so,
subject to the conditions that the copyright notice and this permission
notice are included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Catalog use, 28 Dec 2026

The outcomes catalog reuses the already copied permitted material above:
AffectUI GridBackground in the intro, Arc UI MetricCard anatomy in the
price/window/approval/proof rule panel, BoardUI footer stat band in each
operator foot, Bencho segment language for the seven-day window, Grainient
flat ray asset on the black Career record, and Transitions.dev free press
motion. HorizonX Plasma Orb remains dashboard/login only and is not placed
in the catalog. No Pro material and no supplied outcome images are used in
the catalog.

## Custom fluid background, Motion, Lucide (29 Dec 2026)

- Fluid engine: enonforetsam/fluid, fluid-core, MIT, Copyright (c) 2026 KrackedDevs. Source https://github.com/enonforetsam/fluid at commit 90b129d5dd158577fceac48249f85c5b22408384. Vendored pruned copy in src/vendor/fluid with licence preserved. Palette data pruned to Dropimus black #090A0D, ultramarine #4055E8, white #FFFFFF, citron #D7E64B micro only. Pixel budget lowered to 1280x720, DPR cap 1.25, 30fps cap. Used inside hero record card and behind login identity only. Dither hero identity untouched. Static Grainient record background remains fallback. Reduced motion still frame, offscreen and hidden tab pause, save-data and low-core still frame.
- Motion: npm package motion 15.0.3, imported as motion/react with LazyMotion and domAnimation only, reducedMotion user. Used for hero record entrance, dashboard page transition, app bar and dashboard button press states.
- Lucide: npm package lucide-react 1.96.0, named icon imports only for tree shaking. Dashboard app bar, metric, decision, refresh, download and logout icons.
