import type { AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { AgentCommandAlias } from '../../../../../../shared/agent-launch/catalog/agent-command-aliases'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import {
  isTuiAgentEnabled,
  normalizeDefaultTuiAgent
} from '../../../../../../shared/agent-launch/catalog/tui-agent-selection'
import type { GlobalSettings } from '../../../../../../shared/settings/global-settings-types'

export const DEFAULT_AGENT_AUTO_VALUE = 'auto'
export const DEFAULT_AGENT_BLANK_VALUE = 'blank'

const DEFAULT_AGENT_ALIAS_PREFIX = 'alias:'

export function defaultAgentAliasSelectValue(aliasId: string): string {
  return `${DEFAULT_AGENT_ALIAS_PREFIX}${aliasId}`
}

export function parseDefaultAgentAliasSelectValue(value: string): string | null {
  if (!value.startsWith(DEFAULT_AGENT_ALIAS_PREFIX)) {
    return null
  }
  return value.slice(DEFAULT_AGENT_ALIAS_PREFIX.length) || null
}

export function resolveDefaultAgentAliasOptions({
  aliases,
  disabledTuiAgents,
  activeAlias
}: {
  aliases: readonly AgentCommandAlias[]
  disabledTuiAgents?: readonly TuiAgent[] | null
  activeAlias?: AgentCommandAlias
}): AgentCommandAlias[] {
  const enabled = aliases.filter((alias) => isTuiAgentEnabled(alias.baseAgent, disabledTuiAgents))
  if (activeAlias && !enabled.some((alias) => alias.id === activeAlias.id)) {
    return [...enabled, activeAlias]
  }
  return enabled
}

export type DefaultAgentSelectValue =
  | typeof DEFAULT_AGENT_AUTO_VALUE
  | typeof DEFAULT_AGENT_BLANK_VALUE
  | TuiAgent

export function defaultTuiAgentToSelectValue(value: unknown): DefaultAgentSelectValue {
  const normalized = normalizeDefaultTuiAgent(value)
  if (normalized === null) {
    return DEFAULT_AGENT_AUTO_VALUE
  }
  return normalized
}

export function selectValueToDefaultTuiAgent(value: string): GlobalSettings['defaultTuiAgent'] {
  if (value === DEFAULT_AGENT_AUTO_VALUE) {
    return null
  }
  if (value === DEFAULT_AGENT_BLANK_VALUE) {
    return 'blank'
  }
  return isTuiAgent(value) ? value : null
}

export function resolveDefaultAgentSelectOptions({
  installedAgents,
  disabledTuiAgents,
  savedDefault,
  catalog
}: {
  installedAgents: readonly AgentCatalogEntry[]
  disabledTuiAgents?: readonly TuiAgent[] | null
  savedDefault: GlobalSettings['defaultTuiAgent'] | undefined
  catalog: readonly AgentCatalogEntry[]
}): AgentCatalogEntry[] {
  const enabledInstalled = installedAgents.filter((agent) =>
    isTuiAgentEnabled(agent.id, disabledTuiAgents)
  )
  const normalized = normalizeDefaultTuiAgent(savedDefault)
  if (
    !normalized ||
    normalized === 'blank' ||
    enabledInstalled.some((agent) => agent.id === normalized)
  ) {
    return enabledInstalled
  }
  const savedEntry = catalog.find((agent) => agent.id === normalized)
  return savedEntry ? [...enabledInstalled, savedEntry] : enabledInstalled
}
