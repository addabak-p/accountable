// The six stages, in board order (R32), with their usual probability (R11)
// and colors (spec 2.6). `text` is the ink that reads on the stage color.
// `edge` is the same hue darkened to 3:1 on white: chart marks get it as a thin
// outline, since four of the six fills are lighter than R49's 3:1 for marks.

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'

export interface Stage {
  key: StageKey
  name: string
  color: string
  text: string
  edge: string
  probability: number
  open: boolean
}

export const STAGES: readonly Stage[] = [
  { key: 'new', name: 'New', color: '#06D6A0', text: '#073B4C', edge: '#05A57B', probability: 5, open: true },
  { key: 'qualified', name: 'Qualified', color: '#FFC145', text: '#073B4C', edge: '#B58931', probability: 10, open: true },
  { key: 'proposal', name: 'Proposal', color: '#F78C6B', text: '#073B4C', edge: '#D4785C', probability: 20, open: true },
  { key: 'negotiation', name: 'Negotiation', color: '#118AB2', text: '#FFFFFF', edge: '#118AB2', probability: 40, open: true },
  { key: 'won', name: 'Won', color: '#05A87D', text: '#073B4C', edge: '#05A67C', probability: 100, open: false },
  { key: 'lost', name: 'Lost', color: '#8A9BA1', text: '#073B4C', edge: '#84959B', probability: 0, open: false },
]

export const STAGE_KEYS: readonly StageKey[] = STAGES.map((s) => s.key)
export const OPEN_STAGES: readonly StageKey[] = STAGES.filter((s) => s.open).map((s) => s.key)

const byKey = new Map(STAGES.map((s) => [s.key, s]))

export function stage(key: StageKey): Stage {
  const found = byKey.get(key)
  if (!found) throw new Error(`Unknown stage: ${key}`)
  return found
}

export const stageName = (key: StageKey) => stage(key).name
export const isOpenStage = (key: StageKey) => stage(key).open
