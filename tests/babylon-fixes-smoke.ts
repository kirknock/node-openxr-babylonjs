/**
 * installBabylonFixes (src/babylon-fixes.ts): fixes for Babylon.js bugs.
 *
 *   - before the fix, setAlphaMode(-1) leaves blending on with no blend factors (the bug is still there)
 *   - after it, setAlphaMode(-1) leaves blending off, and the other modes still turn it on
 *   - the WebGL (ThinEngine) and WebGPU (ThinWebGPUEngine) setAlphaMode are both wrapped, once
 */
import * as core from "@babylonjs/core";
import { installBabylonFixes } from "../src/babylon-fixes.js";

function fail(msg: string): never {
  console.error(`BABYLON-FIXES SMOKE: FAIL (${msg})`);
  process.exit(1);
}

type Any = Record<string, any>;

/** Blending and blend factors of target 0 after ALPHA_DISABLE, then `mode`. */
function stateAfter(mode: number): { blend: boolean; factors: unknown[] } {
  const engine = new core.NullEngine() as unknown as Any;
  engine.setAlphaMode(core.Constants.ALPHA_DISABLE);
  engine.setAlphaMode(mode);
  const state = { blend: engine._alphaState._alphaBlend[0] as boolean, factors: Array.from(engine._alphaState._blendFunctionParameters).slice(0, 4) };
  engine.dispose();
  return state;
}

// The bug, unfixed: blending on, factors null (WebGPU blends them as ONE + ONE).
const before = stateAfter(-1);
if (!before.blend || before.factors.some((f) => f !== null)) fail(`expected the unfixed bug, got ${JSON.stringify(before)}`);

const applied = installBabylonFixes(core);
const owners = applied.map((a) => /\((\w+)\)$/.exec(a)?.[1]);
if (!owners.includes("ThinEngine") || !owners.includes("NullEngine")) fail(`ThinEngine and NullEngine not both wrapped: ${applied.join("; ")}`);
const webgpuProto = Object.getPrototypeOf((core as Any).WebGPUEngine.prototype);
if (!webgpuProto.setAlphaMode[Symbol.for("node-openxr-babylonjs.setAlphaModeNegativeIsDisable")]) fail("ThinWebGPUEngine.setAlphaMode not wrapped");
if (installBabylonFixes(core).length !== 0) fail("a second call wrapped again");

const after = stateAfter(-1);
if (after.blend) fail(`setAlphaMode(-1) still turns blending on: ${JSON.stringify(after)}`);
// NullEngine's own setAlphaMode sets only the blend flag, no factors: check that the other modes still turn blending on.
const add = stateAfter(core.Constants.ALPHA_ADD);
if (!add.blend) fail(`ALPHA_ADD no longer turns blending on: ${JSON.stringify(add)}`);

console.log(`BABYLON-FIXES SMOKE: PASS (${applied.length} fixes: ${applied.join("; ")})`);
