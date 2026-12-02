/**
 * The `BABYLON` global of Babylon.js's UMD bundles (babylon.js plus
 * babylonjs.loaders, .gui, .materials, ...), built from the ES module
 * packages, for code written against the global: playground snippets,
 * Babylon's own test scenes, older samples.
 *
 * Most of it is the packages' exports merged into one object. What the UMD
 * entry points add on top, and the ES modules export flat instead:
 *   - BABYLON.Debug: AxesViewer, BoneAxesViewer, PhysicsViewer, RayHelper,
 *     SkeletonViewer, DirectionalLightFrustumViewer, ... (core Legacy/legacy.ts)
 *   - BABYLON.GLTF2.Loader and BABYLON.GLTF2.Loader.Extensions: the glTF 2.0
 *     loader's extension classes (loaders legacy/legacy-glTF2.ts)
 *   - BABYLON.GUI: @babylonjs/gui, when given
 *
 * Plain Babylon.js, usable in a browser as well. Pass the module namespaces:
 *
 *   const BABYLON = createBabylonNamespace({ core, loaders, gui, materials, ... });
 */

type Namespace = Record<string, unknown>;

/** The names core's Debug namespace holds in the UMD bundle (Debug/index.ts). */
const DEBUG_NAMES = ["AxesViewer", "BoneAxesViewer", "DebugLayer", "DebugLayerTab", "PhysicsViewer", "RayHelper", "SkeletonViewer", "DirectionalLightFrustumViewer"];

export interface BabylonModules {
  /** `import * as core from "@babylonjs/core"` */
  core: Namespace;
  /** `@babylonjs/loaders`: its GLTF2 namespace gains Loader and Loader.Extensions. */
  loaders?: Namespace;
  /** `@babylonjs/gui`, as BABYLON.GUI */
  gui?: Namespace;
  /** Packages merged flat, as their UMD bundles add to BABYLON: materials, procedural-textures, post-processes, serializers, ... */
  others?: Namespace[];
}

export function createBabylonNamespace({ core, loaders, gui, others = [] }: BabylonModules): Namespace {
  const BABYLON: Namespace = { ...core, ...(loaders ?? {}) };
  for (const module of others) Object.assign(BABYLON, module);
  if (gui !== undefined) BABYLON.GUI = { ...gui };

  const debug: Namespace = {};
  for (const name of DEBUG_NAMES) if (core[name] !== undefined) debug[name] = core[name];
  BABYLON.Debug = debug;

  const gltf2 = loaders?.GLTF2 as Namespace | undefined;
  if (gltf2 !== undefined) {
    // The UMD bundle's GLTF2.Loader.Extensions holds the extension classes
    // (KHR_*, EXT_*, MSFT_*, ExtrasAsMetadata, ...); GLTF2 itself has them too,
    // so the whole namespace serves for both lookups.
    const extensions: Namespace = { ...gltf2 };
    BABYLON.GLTF2 = { ...gltf2, Loader: { ...gltf2, Extensions: extensions } };
  }
  return BABYLON;
}
