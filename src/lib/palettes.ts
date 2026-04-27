import type { PaletteName } from '@/types/audio'

export const PALETTES: Record<PaletteName, [string, string, string]> = {
  acid:     ['#00ff41', '#39ff14', '#ccff00'],
  void:     ['#0d0221', '#6b2fa0', '#e040fb'],
  neon:     ['#ff00ff', '#00ffff', '#ff6b6b'],
  infrared: ['#1a0000', '#ff4500', '#ffdd00'],
  mono:     ['#111111', '#888888', '#ffffff'],
}

export function getPaletteColors(name: PaletteName): [string, string, string] {
  return PALETTES[name]
}
