import type { PaletteName } from '@/types/audio'

export const PALETTES: Record<PaletteName, [string, string, string]> = {
  acid:        ['#00ff41', '#39ff14', '#ccff00'],
  void:        ['#0d0221', '#6b2fa0', '#e040fb'],
  neon:        ['#ff00ff', '#00ffff', '#ff6b6b'],
  infrared:    ['#1a0000', '#ff4500', '#ffdd00'],
  mono:        ['#111111', '#888888', '#ffffff'],
  sunset:      ['#1a0033', '#ff6b35', '#ffd700'],
  ocean:       ['#000d1a', '#006994', '#00ffff'],
  techno:      ['#000000', '#00e5ff', '#ffffff'],
  fire:        ['#0d0000', '#cc2200', '#ff9500'],
  ultraviolet: ['#0a0015', '#5500cc', '#ff00aa'],
}

export function getPaletteColors(name: PaletteName): [string, string, string] {
  return PALETTES[name]
}

export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[]
