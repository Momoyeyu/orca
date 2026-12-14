import { useState } from 'react'
import { SquareTerminal } from 'lucide-react'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { AgentAliasDialog } from '@/components/settings/agents/launch/AgentAliasDialog'
import {
  manualOverrideReplacedByAlias,
  toastManualCommandReplaced
} from '@/components/settings/agents/launch/agent-alias-notifications'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store/index'
import { appStoreActions } from '@/store/actions'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import {
  activeAgentCommandAlias,
  type AgentCommandAlias
} from '../../../../shared/agent-launch/catalog/agent-command-aliases'
import { agentLaunchSettingsMutationUpdates } from '../../../../shared/agent-launch/choices/agent-launch-settings'

export function AgentStepAliasControls({
  aliases,
  cmdOverrides,
  initialBaseAgent,
  elevated = false,
  onSelectAgent,
  onRefreshAgents
}: {
  aliases: readonly AgentCommandAlias[]
  cmdOverrides: Partial<Record<TuiAgent, string>>
  initialBaseAgent?: TuiAgent
  elevated?: boolean
  onSelectAgent: (agent: TuiAgent) => void
  onRefreshAgents?: () => void | Promise<unknown>
}): React.JSX.Element {
  const t = useTranslate()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [pendingAliasId, setPendingAliasId] = useState<string | null>(null)

  const refreshAgents = async (): Promise<void> => {
    if (onRefreshAgents) {
      await onRefreshAgents()
    } else {
      await appStoreActions.refreshDetectedAgents()
      await appStoreActions.refreshNativeDetectedAgents()
    }
  }

  const applySavedAlias = async (alias: AgentCommandAlias): Promise<void> => {
    const current = useAppStore.getState().settings
    if (!current) {
      return
    }
    const previousManual = manualOverrideReplacedByAlias(
      alias,
      current.agentAliases ?? [],
      current.agentCmdOverrides ?? {}
    )
    const updates = agentLaunchSettingsMutationUpdates(
      current,
      { type: 'alias-save', alias, apply: true },
      window.api.platform.get().platform
    )
    await useAppStore.getState().updateSettingsOrThrow(updates)
    onSelectAgent(alias.baseAgent)
    await refreshAgents()
    if (previousManual) {
      toastManualCommandReplaced({
        alias,
        previousCommand: previousManual,
        t,
        onUndo: () => {
          const latest = useAppStore.getState().settings
          void useAppStore
            .getState()
            .updateSettingsOrThrow({
              agentCmdOverrides: {
                ...latest?.agentCmdOverrides,
                [alias.baseAgent]: previousManual
              }
            })
            .then(refreshAgents)
        }
      })
    }
  }

  const saveAlias = async (alias: AgentCommandAlias, apply: boolean): Promise<void> => {
    if (apply) {
      await applySavedAlias(alias)
      return
    }
    const current = useAppStore.getState().settings
    if (!current) {
      return
    }
    const updates = agentLaunchSettingsMutationUpdates(
      current,
      { type: 'alias-save', alias, apply: false },
      window.api.platform.get().platform
    )
    await useAppStore.getState().updateSettingsOrThrow(updates)
  }

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
        <SquareTerminal className="size-3.5 shrink-0" />
        <span>
          {aliases.length > 0
            ? t('components.onboarding.agentStep.agentAliasesLabel', 'Agent aliases:')
            : t(
                'components.onboarding.agentStep.customCommandPrompt',
                'Using a custom command or wrapper?'
              )}
        </span>
        {aliases.map((alias) => {
          const isActive =
            activeAgentCommandAlias(aliases, alias.baseAgent, cmdOverrides)?.id === alias.id
          return (
            <button
              key={alias.id}
              type="button"
              disabled={pendingAliasId !== null}
              aria-pressed={isActive}
              title={`${getAgentLabel(alias.baseAgent)} · ${alias.command}`}
              onClick={() => {
                setPendingAliasId(alias.id)
                void applySavedAlias(alias)
                  .catch(() => {})
                  .finally(() => setPendingAliasId(null))
              }}
              className={cn(
                'inline-flex h-5 max-w-full items-center rounded px-1.5 text-2xs leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
                isActive
                  ? 'bg-foreground/10 text-foreground'
                  : 'bg-muted text-foreground/80 hover:bg-accent hover:text-foreground'
              )}
            >
              <span className="truncate">{alias.label}</span>
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="font-medium text-foreground underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('components.onboarding.agentStep.addAgentAlias', 'Add an agent alias')}
        </button>
      </div>
      <AgentAliasDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialBaseAgent={initialBaseAgent}
        existingAliases={aliases}
        cmdOverrides={cmdOverrides}
        elevated={elevated}
        onSave={saveAlias}
      />
    </>
  )
}
