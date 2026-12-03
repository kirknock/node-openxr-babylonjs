/**
 * Fixes for bugs in Babylon.js itself (not in the node-openxr platform),
 * applied to the app's copy of @babylonjs/core until Babylon.js has them.
 *
 *   import * as core from "@babylonjs/core";
 *   installBabylonFixes(core);
 *
 * Call it once, after @babylonjs/core is loaded and before engines render.
 * Each fix patches a prototype, so it reaches every engine, including those
 * created earlier. Calling it again does nothing.
 *
 * ## setAlphaMode(-1) turns blending on without blend factors (Babylon.js 9.33.2, still in 9.38.1)
 *
 * An engine's alpha mode starts as -1, "never set" (AbstractEngine._alphaMode
 * is Array(8).fill(-1)), and getAlphaMode() returns it as it is. Code that
 * saves the mode and restores it afterwards therefore calls setAlphaMode(-1)
 * on an engine where nothing set a mode before. One such place is
 * IblShadowsVoxelRenderer._copyMipMap, after every voxelization of the IBL
 * shadows:
 *
 *   const previousAlphaMode = this._engine.getAlphaMode();   // -1
 *   this._engine.setAlphaMode(Constants.ALPHA_DISABLE);
 *   ... copy the voxel grid's mips ...
 *   this._engine.setAlphaMode(previousAlphaMode);            // setAlphaMode(-1)
 *
 * setAlphaMode() treats every mode other than ALPHA_DISABLE (0) as "blending
 * on" (alphaBlend = mode !== 0), and AlphaState.setAlphaMode() sets blend
 * factors only for the known modes, so after -1 blending is on and the factors
 * are still null.
 *
 * - **WebGPU:** WebGPUCacheRenderPipeline._GetAphaBlendFactor maps a null
 *   factor to "one", so every following pass blends ONE + ONE. Babylon's IBL
 *   shadows then wash the frame out to white: the voxel tracing output
 *   saturates to "no shadow", the shadow accumulation (a half-float texture
 *   that isn't cleared) grows by one every frame, and the materials multiply
 *   their lighting by it. Babylon's tests "IBL Voxel Shadowing" (three of them)
 *   and "IBL Screen-space Shadowing" (two) fail by 85-88 % of pixels.
 * - **WebGL:** nothing shows, because gl.blendFunc keeps its default (ONE,
 *   ZERO), which replaces the target as if blending were off.
 *
 * The fix: setAlphaMode() takes a negative mode as ALPHA_DISABLE, so that
 * restoring a mode that was never set leaves blending off, as it was before.
 * Every save-and-restore of getAlphaMode() is covered, not only _copyMipMap.
 * With it the five tests pass on WebGPU (0.00-1.29 %).
 *
 * Remove the fix once the Babylon.js version in use has its own.
 */

type Namespace = Record<string, unknown>;

/** Babylon's ALPHA_DISABLE (Constants.ALPHA_DISABLE). */
const ALPHA_DISABLE = 0;

/** Marks a setAlphaMode() this module has already wrapped. */
const FIXED = Symbol.for("node-openxr-babylonjs.setAlphaModeNegativeIsDisable");

type SetAlphaMode = ((mode: number, ...rest: unknown[]) => void) & { [FIXED]?: true };

/**
 * The engine classes whose prototype chains hold a setAlphaMode(): ThinEngine's
 * for WebGL, ThinWebGPUEngine's for WebGPU (not exported, so reached through
 * WebGPUEngine), NullEngine's own.
 */
const ENGINE_CLASSES = ["ThinEngine", "Engine", "WebGPUEngine", "NullEngine", "AbstractEngine"];

/** Applies the fixes above to `core`, the @babylonjs/core module. Returns the names of the fixes applied. */
export function installBabylonFixes(core: Namespace): string[] {
  const applied: string[] = [];
  const seen = new Set<object>();
  for (const name of ENGINE_CLASSES) {
    const engineClass = core[name] as { prototype?: object } | undefined;
    for (let proto = engineClass?.prototype; proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto) as object) {
      if (seen.has(proto) || !Object.prototype.hasOwnProperty.call(proto, "setAlphaMode")) continue;
      seen.add(proto);
      const original = (proto as { setAlphaMode: SetAlphaMode }).setAlphaMode;
      if (typeof original !== "function" || original[FIXED]) continue;
      const fixed: SetAlphaMode = function (this: unknown, mode: number, ...rest: unknown[]) {
        // -1 is "never set", what getAlphaMode() returns on a new engine: restoring it means no blending.
        return original.call(this, mode < 0 ? ALPHA_DISABLE : mode, ...rest);
      };
      fixed[FIXED] = true;
      (proto as { setAlphaMode: SetAlphaMode }).setAlphaMode = fixed;
      applied.push(`setAlphaMode(-1) is ALPHA_DISABLE (${proto.constructor.name})`);
    }
  }
  return applied;
}
