/**
 * createBabylonNamespace (src/babylon-namespace.ts): the UMD-shaped BABYLON
 * from the ES modules.
 *
 *   - core and loaders exports merged (Engine, SceneLoader, GLTFFileLoader)
 *   - BABYLON.Debug.AxesViewer / PhysicsViewer / SkeletonViewer
 *   - BABYLON.GLTF2.Loader.Extensions.KHR_materials_variants and GLTF2.GLTFLoader
 *   - BABYLON.GUI from the gui module, others merged flat
 */
import * as core from "@babylonjs/core";
import * as loaders from "@babylonjs/loaders";
import { createBabylonNamespace } from "../src/babylon-namespace.js";

function fail(msg: string): never {
  console.error(`BABYLON-NAMESPACE SMOKE: FAIL (${msg})`);
  process.exit(1);
}

type Any = Record<string, any>;

const gui = { AdvancedDynamicTexture: class {} };
const materials = { GridMaterial: class {} };
const BABYLON: Any = createBabylonNamespace({ core, loaders, gui, others: [materials] });

if (BABYLON.Engine !== core.Engine || BABYLON.SceneLoader !== core.SceneLoader) fail("core exports");
if (typeof BABYLON.GLTFFileLoader !== "function") fail("loaders exports");
for (const name of ["AxesViewer", "PhysicsViewer", "SkeletonViewer"]) {
  if (BABYLON.Debug[name] !== (core as Any)[name]) fail(`BABYLON.Debug.${name}`);
}
if (typeof BABYLON.GLTF2.GLTFLoader !== "function") fail("BABYLON.GLTF2.GLTFLoader");
if (typeof BABYLON.GLTF2.Loader.Extensions.KHR_materials_variants !== "function") fail("BABYLON.GLTF2.Loader.Extensions.KHR_materials_variants");
if (BABYLON.GUI.AdvancedDynamicTexture !== gui.AdvancedDynamicTexture) fail("BABYLON.GUI");
if (BABYLON.GridMaterial !== materials.GridMaterial) fail("others merged flat");

console.log("BABYLON-NAMESPACE SMOKE: PASS");
