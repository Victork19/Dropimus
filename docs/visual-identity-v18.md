# Dropimus visual identity v18

Victor brief 28 Dec 2026. Execution order followed: typography, hero,
core system, dashboard/operator, secondary screens, motion/responsive.

## Typography
- Display: Clash Display 500/600/700 (headlines, major headings).
- Interface: General Sans 400/500/600/700 (dashboard, nav, forms,
  buttons, body, tables, activity).
- Metadata only: IBM Plex Mono 400/500 (labels, identifiers).
- Licence: Indian Type Foundry Free Font License via Fontshare.
  Free personal and commercial use; font files may not be modified,
  subset, redistributed or offered inside a tool for others. Therefore
  served unmodified from Fontshare CDN (two stylesheet links; a combined
  request substituted Switzer for General Sans in testing, so families
  load separately). CSP already allowed api.fontshare.com and
  cdn.fontshare.com. Fraunces and Instrument Sans removed.

## Colour and material (unchanged)
Black #090A0D, white #FFFFFF, exact ultramarine #4055E8 only, acid citron #D7E64B micro-accent. No other blue anywhere. Dither
preserved as material: quieter near copy, localised ultramarine light,
grain, vignette. Desk keeps its existing palette; only its typeface
moved Satoshi to General Sans.

## Hero
Choose an / OUTCOME. in Clash Display. Supporting lines separated:
"An operator works your pursuit daily." / "Nothing moves without your
approval." One CTA: Hire an operator. No price in hero; pricing lives
in hiring/catalog experience.

## System
Tokens in src/v18.css: type scale, motion timings (micro 160ms,
button 190ms, component 340ms, page 420ms), easing, radii, focus,
disabled, tabular numerals for prices/metrics. Status, proof,
approval and empty states keep honest language; no fake evidence,
no animated success disguising missing information.

## Honest gaps
Auth is desk login only (no consumer registration exists to redesign).
Emails and social previews not rebuilt in this pass. Screenshots
blocked by headless browser WebGL policy in this environment;
visual verification pending Victor eye on preview deploy.
