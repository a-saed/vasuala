import type { PaletteName } from '@/types/audio'

export const PALETTES: Record<PaletteName, [string, string, string]> = {
  // Dark / Cinematic
  midnight: ['#000814', '#001d3d', '#00b4d8'],  // cold infinite space
  amber:    ['#0d0500', '#3d1a00', '#ff9500'],   // warm ancient fire
  crimson:  ['#0d0000', '#330000', '#ff2244'],   // intense dramatic
  ice:      ['#000d1a', '#003366', '#e8f4fd'],   // cold precision
  ash:      ['#0a0a0a', '#2a2a2a', '#c8c8c8'],  // monochrome minimal

  // Psychedelic
  neon:   ['#0d001a', '#ff00ff', '#00ffff'],     // classic rave neon
  acid:   ['#001a00', '#39ff14', '#ccff00'],     // toxic energetic
  solar:  ['#1a0500', '#ff6600', '#ffdd00'],     // warm explosion
  plasma: ['#0a0015', '#7700cc', '#ff00aa'],     // electric psychedelic
  prism:  ['#1a0020', '#ff0088', '#0088ff'],     // full spectrum
}

export function getPaletteColors(name: PaletteName): [string, string, string] {
  return PALETTES[name]
}

export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[]
