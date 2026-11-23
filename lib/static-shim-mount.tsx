'use client';
import './static-api-shim';

// Added to the layout only by scripts/build-static.mjs, so the normal build never bundles the shim.
export default function StaticShim() {
  return null;
}
