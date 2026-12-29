/* Dropimus-pruned fluid-core data (MIT, Copyright (c) 2026 KrackedDevs; see ../LICENSE).
   Engine/screen/material/lens indices preserved from upstream. Palette data is
   pruned to the Dropimus tokens only: black, ultramarine, white, citron. */
export const FIELDS = ["noise","flow","cellular","gyroid","truchet","interfere","kaleido","lines","grid","golden","smoke","crystal","honeycomb","bloom","sweep","marble","plaid","curtain","stitch","pursuit","chladni","cassini","topo","eddy"];
export const FIELD_TUNE = [[1,3,1.5,8],[1,2.8,2,7],[1.2,3,1.5,8],[1,2.8,2,8],[0.8,2.2,1.5,6],[1,2.5,2,8],[1,2.5,2,9],[1,3,1.5,7],[1,2.5,1.5,6],[1,2.5,2,8],[1,2.8,3,9],[1,2.5,2,9],[0.8,2.2,1.5,6],[0.7,1.6,1,5],[0.8,1.8,1.5,5],[0.9,2.4,2.5,8],[0.9,2.4,1.5,6],[0.8,2,2,7],[0.7,1.6,1.5,8],[0.7,1.7,1.5,7],[0.8,2,1.5,9],[0.8,1.8,2.5,9],[0.9,2.2,2,7],[0.7,1.6,2,8]];
export const FIELD_STATUS = ["NOISE FIELD","FLOW FIELD","CELLULAR FIELD","GYROID FIELD","TRUCHET FIELD","INTERFERENCE FIELD","KALEIDOSCOPE FIELD","LINES FIELD","GRID FIELD","GOLDEN FIELD","SMOKE FIELD","CRYSTAL FIELD","HONEYCOMB FIELD","BLOOM FIELD","SWEEP FIELD","MARBLE FIELD","PLAID FIELD","CURTAIN FIELD","STITCH FIELD","PURSUIT FIELD","CHLADNI FIELD","CASSINI FIELD","TOPO FIELD","EDDY FIELD"];
export const PALETTES = ["dropimus","dropimus","dropimus","dropimus","dropimus","dropimus","dropimus","dropimus"];
const DROPIMUS_RGB = [[0.035,0.039,0.051],[0.251,0.333,0.910],[0.251,0.333,0.910],[1,1,1]];
export const PALETTES_RGB = [DROPIMUS_RGB,DROPIMUS_RGB,DROPIMUS_RGB,DROPIMUS_RGB,DROPIMUS_RGB,DROPIMUS_RGB,DROPIMUS_RGB];
export const SCREENS = ["square","hex","ascii","dither","glitch"];
export const MATERIALS = ["none","glass","metal","sand","liquid","molten","paint"];
export const LENSES = ["none","square","invert","mobius","droste","hyperbolic","julia","cube","exp","sine","joukowski","newton","modular","ground"];
export const BLENDS = ["normal","multiply","screen","add","difference","overlay"];
export const LOOKS = [{"label":"DROPIMUS","field":10,"cols":["#090A0D","#4055E8","#4055E8","#FFFFFF"],"p":[0.12,1.15,2.7,0.012,1,10,0,8,28,0,0,1]}];
