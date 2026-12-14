import { toast } from 'sonner'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import type { Translate } from '@/i18n/use-translate'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { AgentLaunchSettingsMutation } from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import {
  activeAgentCommandAlias,
  type AgentCommandAlias
} from '../../../../../../shared/agent-launch/catalog/agent-command-aliases'

export async function applyAgentCommandAlias({
  alias,
  aliases,
  cmdOverrides,
  mutate,
  onCommandChanged,
  t
}: {
  alias: AgentCommandAlias
  aliases: readonly AgentCommandAlias[]
  cmdOverrides: Partial<Record<TuiAgent, string>>
  mutate: (mutation: AgentLaunchSettingsMutation) => Promise<void>
  onCommandChanged?: () => void
  t: Translate
}): Promise<void> {
  const previousManual = manualOverrideReplacedByAlias(alias, aliases, cmdOverrides)
  await mutate({ type: 'alias-save', alias, apply: true })
  onCommandChanged?.()
  if (previousManual) {
    toastManualCommandReplaced({
      alias,
      previousCommand: previousManual,
      t,
      onUndo: () => {
        void mutate({ type: 'command', agent: alias.baseAgent, value: previousManual }).then(() =>
          onCommandChanged?.()
        )
      }
    })
  }
}

export function manualOverrideReplacedByAlias(
  alias: AgentCommandAlias,
  aliases: readonly AgentCommandAlias[],
  cmdOverrides: Partial<Record<TuiAgent, string>>
): string | null {
  const current = cmdOverrides[alias.baseAgent]?.trim()
  if (!current || current === alias.command) {
    return null
  }
  return activeAgentCommandAlias(aliases, alias.baseAgent, cmdOverrides) ? null : current
}

export function toastManualCommandReplaced({
  alias,
  previousCommand,
  onUndo,
  t
}: {
  alias: AgentCommandAlias
  previousCommand: string
  onUndo: () => void
  t: Translate
}): void {
  toast(
    t(
      'settings.agents.aliases.replacedManualCommandToast',
      'Using {{label}}. Replaced the custom command for {{agent}}.',
      { label: alias.label, agent: getAgentLabel(alias.baseAgent) }
    ),
    {
      description: previousCommand,
      action: {
        label: t('settings.agents.aliases.undo', 'Undo'),
        onClick: onUndo
      }
    }
  )
}

export function toastAgentAliasDeleted({
  alias,
  wasActive,
  onUndo,
  t
}: {
  alias: AgentCommandAlias
  wasActive: boolean
  onUndo: () => void
  t: Translate
}): void {
  toast(
    wasActive
      ? t(
          'settings.agents.aliases.deletedActiveToast',
          'Deleted {{label}}. {{agent}} command was reset to the default.',
          { label: alias.label, agent: getAgentLabel(alias.baseAgent) }
        )
      : t('settings.agents.aliases.deletedToast', 'Deleted alias {{label}}.', {
          label: alias.label
        }),
    {
      action: {
        label: t('settings.agents.aliases.undo', 'Undo'),
        onClick: onUndo
      }
    }
  )
}
