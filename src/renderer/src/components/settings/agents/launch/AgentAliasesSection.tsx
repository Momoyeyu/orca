import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import type {
  AgentLaunchSettings,
  AgentLaunchSettingsMutation
} from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import {
  activeAgentCommandAlias,
  type AgentCommandAlias
} from '../../../../../../shared/agent-launch/catalog/agent-command-aliases'
import { SettingsBadge } from '../../form-controls/SettingsFormControls'
import { SettingsGroup, SettingsGroupScrollRows } from '../../section-layout/SettingsGroup'
import { AgentAliasDialog } from './AgentAliasDialog'
import { AGENT_ALIASES_SECTION_ID } from './agent-alias-search'
import { applyAgentCommandAlias, toastAgentAliasDeleted } from './agent-alias-notifications'

export function AgentAliasesSection({
  settings,
  mutate,
  onCommandChanged
}: {
  settings: AgentLaunchSettings
  mutate: (mutation: AgentLaunchSettingsMutation) => Promise<void>
  onCommandChanged?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const aliases = settings.agentAliases ?? []
  const [dialog, setDialog] = useState<{ open: boolean; alias: AgentCommandAlias | null }>({
    open: false,
    alias: null
  })

  const applyAlias = async (alias: AgentCommandAlias): Promise<void> => {
    await applyAgentCommandAlias({
      alias,
      aliases,
      cmdOverrides: settings.agentCmdOverrides,
      mutate,
      onCommandChanged,
      t
    })
  }

  const saveAlias = async (alias: AgentCommandAlias, apply: boolean): Promise<void> => {
    if (apply) {
      await applyAlias(alias)
      return
    }
    await mutate({ type: 'alias-save', alias, apply: false })
  }

  const deleteAlias = async (alias: AgentCommandAlias): Promise<void> => {
    const wasActive =
      activeAgentCommandAlias(aliases, alias.baseAgent, settings.agentCmdOverrides)?.id === alias.id
    await mutate({ type: 'alias-delete', id: alias.id })
    if (wasActive) {
      onCommandChanged?.()
    }
    toastAgentAliasDeleted({
      alias,
      wasActive,
      t,
      onUndo: () => {
        void mutate({ type: 'alias-save', alias, apply: wasActive }).then(() => {
          if (wasActive) {
            onCommandChanged?.()
          }
        })
      }
    })
  }

  const addButton = (
    <Button
      type="button"
      variant="outline"
      size="xs"
      className="gap-1.5"
      onClick={() => setDialog({ open: true, alias: null })}
    >
      <Plus className="size-3.5" />
      {t('settings.agents.aliases.add', 'Add alias')}
    </Button>
  )

  return (
    <>
      <SettingsGroup
        id={AGENT_ALIASES_SECTION_ID}
        title={t('settings.agents.aliases.title', 'Agent aliases')}
        description={t(
          'settings.agents.aliases.description',
          'Launch an agent through a wrapper or custom command while keeping its models, permissions, and Chat UI support.'
        )}
        action={aliases.length > 0 ? addButton : undefined}
        wrapAction
      >
        {aliases.length === 0 ? (
          <div
            data-settings-row=""
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <p className="text-xs text-muted-foreground">
              {t(
                'settings.agents.aliases.empty',
                'No aliases yet. Add one to launch an agent through a wrapper or custom command.'
              )}
            </p>
            {addButton}
          </div>
        ) : (
          <SettingsGroupScrollRows
            rowCount={aliases.length}
            label={t('settings.agents.aliases.title', 'Agent aliases')}
          >
            {aliases.map((alias) => {
              const isActive =
                activeAgentCommandAlias(aliases, alias.baseAgent, settings.agentCmdOverrides)
                  ?.id === alias.id
              const editLabel = t('settings.agents.aliases.editAlias', 'Edit {{label}}', {
                label: alias.label
              })
              const deleteLabel = t('settings.agents.aliases.deleteAlias', 'Delete {{label}}', {
                label: alias.label
              })
              return (
                <div
                  key={alias.id}
                  data-settings-row=""
                  className="flex flex-wrap items-center gap-3 py-3"
                >
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border/50 bg-background/50">
                    <AgentIcon agent={alias.baseAgent} size={16} />
                  </div>
                  <div className="min-w-40 flex-1">
                    <div className="truncate text-sm font-medium">{alias.label}</div>
                    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground">
                      <span className="shrink-0">{getAgentLabel(alias.baseAgent)}</span>
                      <span aria-hidden className="shrink-0 text-muted-foreground/60">
                        ·
                      </span>
                      <span className="truncate font-mono">{alias.command}</span>
                    </div>
                  </div>
                  <div className="ml-auto flex shrink-0 items-center gap-1.5">
                    {isActive ? (
                      <SettingsBadge tone="accent" className="mr-1">
                        {t('settings.agents.aliases.active', 'Active')}
                      </SettingsBadge>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        className="mr-1"
                        onClick={() => void applyAlias(alias)}
                      >
                        {t('settings.agents.aliases.use', 'Use')}
                      </Button>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={editLabel}
                          className="size-7 text-muted-foreground hover:text-foreground"
                          onClick={() => setDialog({ open: true, alias })}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" sideOffset={4}>
                        {editLabel}
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={deleteLabel}
                          className="size-7 text-muted-foreground hover:text-destructive"
                          onClick={() => void deleteAlias(alias)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" sideOffset={4}>
                        {deleteLabel}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              )
            })}
          </SettingsGroupScrollRows>
        )}
      </SettingsGroup>
      <AgentAliasDialog
        open={dialog.open}
        alias={dialog.alias}
        existingAliases={aliases}
        cmdOverrides={settings.agentCmdOverrides}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        onSave={saveAlias}
      />
    </>
  )
}
