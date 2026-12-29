export interface FluidParams {
  field?: string | number;
  colors?: string[];
  speed?: number;
  zoom?: number;
  warp?: number;
  grain?: number;
  seed?: number;
  paused?: boolean;
  respectReducedMotion?: boolean;
  material?: string | number;
  screen?: string | number;
}
export declare class FluidMount {
  constructor(container: Element, params?: FluidParams);
  destroy(): void;
  pause(): this;
  play(): this;
}
export declare function createFluid(container: Element, params?: FluidParams): FluidMount;
