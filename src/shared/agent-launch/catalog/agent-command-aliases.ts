import { isTuiAgent } from './tui-agent-config'
import type { TuiAgent } from './tui-agent'
import { structuredAgentCommandPlan } from '../startup/tui-agent-launch-command-override'

export type AgentCommandAlias = {
  id: string
  label: string
  baseAgent: TuiAgent
  command: string
}

export type AgentCommandAliasDraft = Omit<AgentCommandAlias, 'id'> & { id?: string }

export type AgentCommandGlobalSettings = {
  /** Per-agent CLI command overrides. A missing key means use the catalog default binary name. */
  agentCmdOverrides: Partial<Record<TuiAgent, string>>
  /** Named command presets bound to a base agent; activating one sets agentCmdOverrides[baseAgent]. */
  agentAliases: AgentCommandAlias[]
}

export const MAX_AGENT_COMMAND_ALIASES = 32
export const MAX_AGENT_COMMAND_ALIAS_ID_LENGTH = 64
export const MAX_AGENT_COMMAND_ALIAS_LABEL_LENGTH = 60
export const MAX_AGENT_COMMAND_ALIAS_COMMAND_LENGTH = 2048
export const AGENT_COMMAND_ALIAS_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const PROGRAM_EXTENSION = /\.(?:exe|cmd|bat|ps1|sh|mjs|cjs|js)$/i

export function hasAgentCommandAliasControlChars(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if (code <= 0x1f || code === 0x7f) {
      return true
    }
  }
  return false
}

function isReservedAliasId(id: string): boolean {
  return id === 'blank' || isTuiAgent(id)
}

function isStringRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function slugifyPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function programNameForSlug(command: string): string {
  const plan = structuredAgentCommandPlan(command)
  const program = plan?.program ?? command.trim().split(/\s+/)[0] ?? ''
  const segments = program.split(/[\\/]/)
  return (segments.at(-1) ?? '').replace(PROGRAM_EXTENSION, '')
}

export function slugifyAgentCommandAliasId(
  label: string,
  command: string,
  existing: readonly AgentCommandAlias[]
): string {
  const raw = slugifyPart(label) || slugifyPart(programNameForSlug(command)) || 'custom'
  const trimmed = raw.slice(0, 48).replace(/-+$/g, '') || 'custom'
  const base = isReservedAliasId(trimmed) ? `alias-${trimmed}` : trimmed
  const taken = new Set(existing.map((entry) => entry.id))
  if (!taken.has(base) && !isReservedAliasId(base)) {
    return base
  }
  for (let suffix = 2; ; suffix++) {
    const candidate = `${base}-${suffix}`
    if (!taken.has(candidate) && !isReservedAliasId(candidate)) {
      return candidate
    }
  }
}

export function validateAgentCommandAlias(
  draft: AgentCommandAliasDraft,
  existing: readonly AgentCommandAlias[],
  platform?: NodeJS.Platform
): { ok: true; alias: AgentCommandAlias } | { ok: false; error: string } {
  if (!draft || typeof draft !== 'object') {
    return { ok: false, error: 'Alias must be an object.' }
  }
  if (typeof draft.label !== 'string') {
    return { ok: false, error: 'Alias name is required.' }
  }
  const label = draft.label.trim()
  if (
    !label ||
    label.length > MAX_AGENT_COMMAND_ALIAS_LABEL_LENGTH ||
    hasAgentCommandAliasControlChars(draft.label)
  ) {
    return {
      ok: false,
      error: `Alias name must be 1–${MAX_AGENT_COMMAND_ALIAS_LABEL_LENGTH} characters without control characters.`
    }
  }
  if (!isTuiAgent(draft.baseAgent)) {
    return { ok: false, error: 'Choose a built-in base agent for the alias.' }
  }
  if (typeof draft.command !== 'string') {
    return { ok: false, error: 'Alias command is required.' }
  }
  const command = draft.command.trim()
  if (!command || command.length > MAX_AGENT_COMMAND_ALIAS_COMMAND_LENGTH) {
    return {
      ok: false,
      error: `Alias command must be 1–${MAX_AGENT_COMMAND_ALIAS_COMMAND_LENGTH} characters.`
    }
  }
  const plan = structuredAgentCommandPlan(command, platform)
  if (!plan?.program) {
    return {
      ok: false,
      error:
        'Alias command must start with a program and cannot contain shell operators, substitutions, or wildcards.'
    }
  }
  const explicitId = typeof draft.id === 'string' ? draft.id.trim() : ''
  const id = explicitId || slugifyAgentCommandAliasId(label, command, existing)
  if (
    id.length > MAX_AGENT_COMMAND_ALIAS_ID_LENGTH ||
    !AGENT_COMMAND_ALIAS_ID_PATTERN.test(id) ||
    isReservedAliasId(id)
  ) {
    return {
      ok: false,
      error:
        'Alias ID must be a lowercase slug (a-z, 0-9, hyphens) distinct from built-in agent IDs.'
    }
  }
  if (existing.some((entry) => entry.id === id)) {
    return { ok: false, error: 'An alias with this ID already exists.' }
  }
  return { ok: true, alias: { id, label, baseAgent: draft.baseAgent, command } }
}

export function normalizeAgentCommandAliases(
  value: unknown,
  platform?: NodeJS.Platform
): AgentCommandAlias[] {
  if (!Array.isArray(value)) {
    return []
  }
  const normalized: AgentCommandAlias[] = []
  for (const entry of value) {
    if (normalized.length >= MAX_AGENT_COMMAND_ALIASES) {
      break
    }
    if (!isStringRecord(entry) || typeof entry.id !== 'string' || !entry.id.trim()) {
      continue
    }
    if (!isTuiAgent(entry.baseAgent)) {
      continue
    }
    const draft: AgentCommandAliasDraft = {
      id: entry.id,
      label: typeof entry.label === 'string' ? entry.label : '',
      baseAgent: entry.baseAgent,
      command: typeof entry.command === 'string' ? entry.command : ''
    }
    const result = validateAgentCommandAlias(draft, normalized, platform)
    if (result.ok) {
      normalized.push(result.alias)
    }
  }
  return normalized
}

export function findAgentCommandAlias(
  aliases: readonly AgentCommandAlias[] | undefined,
  id: string | null | undefined
): AgentCommandAlias | undefined {
  if (!id) {
    return undefined
  }
  return aliases?.find((entry) => entry.id === id)
}

export function activeAgentCommandAlias(
  aliases: readonly AgentCommandAlias[] | undefined,
  agent: TuiAgent,
  cmdOverrides: Partial<Record<TuiAgent, string>> | null | undefined
): AgentCommandAlias | undefined {
  const override = cmdOverrides?.[agent]?.trim()
  if (!override) {
    return undefined
  }
  return aliases?.find((entry) => entry.baseAgent === agent && entry.command.trim() === override)
}

export function agentCommandAliasesFor(
  aliases: readonly AgentCommandAlias[] | undefined,
  agent: TuiAgent
): AgentCommandAlias[] {
  return (aliases ?? []).filter((entry) => entry.baseAgent === agent)
}
