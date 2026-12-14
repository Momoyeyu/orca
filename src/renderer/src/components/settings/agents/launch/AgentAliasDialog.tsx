import { useId, useState } from 'react'
import { getAgentCatalog, getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { AgentVariantIcon } from '@/components/agent/icons/AgentVariantIcon'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { DialogCancel, DialogError, DialogWarning } from '@/components/ui/dialog-parts'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import {
  activeAgentCommandAlias,
  validateAgentCommandAlias,
  type AgentCommandAlias
} from '../../../../../../shared/agent-launch/catalog/agent-command-aliases'

export type AgentAliasDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  alias?: AgentCommandAlias | null
  initialBaseAgent?: TuiAgent
  existingAliases: readonly AgentCommandAlias[]
  cmdOverrides?: Partial<Record<TuiAgent, string>>
  /** Sits above the onboarding overlay (z-100). */
  elevated?: boolean
  onSave: (alias: AgentCommandAlias, apply: boolean) => void | Promise<void>
}

async function submitAgentAliasForm({
  setSaving,
  onSave,
  onOpenChange,
  nextAlias,
  apply,
  saveFailedMessage
}: {
  setSaving: (saving: boolean) => void
  onSave: (alias: AgentCommandAlias, apply: boolean) => void | Promise<void>
  onOpenChange: (open: boolean) => void
  nextAlias: AgentCommandAlias
  apply: boolean
  saveFailedMessage: string
}): Promise<string | null> {
  setSaving(true)
  try {
    await onSave(nextAlias, apply)
    onOpenChange(false)
    return null
  } catch (error) {
    return error instanceof Error && error.message ? error.message : saveFailedMessage
  } finally {
    setSaving(false)
  }
}

export function AgentAliasDialog({
  open,
  onOpenChange,
  alias,
  initialBaseAgent,
  existingAliases,
  cmdOverrides,
  elevated = false,
  onSave
}: AgentAliasDialogProps): React.JSX.Element {
  const t = useTranslate()
  const [saving, setSaving] = useState(false)
  const saveFailedMessage = t(
    'settings.agents.aliases.saveFailed',
    'Couldn’t save the alias. Try again.'
  )
  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent
        size="form"
        busy={saving}
        overlayClassName={elevated ? 'z-[120]' : undefined}
        className={elevated ? 'z-[130]' : undefined}
      >
        {open ? (
          <AgentAliasForm
            alias={alias}
            initialBaseAgent={initialBaseAgent}
            existingAliases={existingAliases}
            cmdOverrides={cmdOverrides}
            elevated={elevated}
            saving={saving}
            onSubmit={(nextAlias, apply) =>
              submitAgentAliasForm({
                setSaving,
                onSave,
                onOpenChange,
                nextAlias,
                apply,
                saveFailedMessage
              })
            }
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function localizeValidationError(error: string, t: Translate): string {
  if (error.startsWith('Alias name')) {
    return t('settings.agents.aliases.errorName', 'Enter a name up to 60 characters.')
  }
  if (error.startsWith('Alias command must start')) {
    return t(
      'settings.agents.aliases.errorCommandSyntax',
      'Start with an executable. Shell operators, substitutions, and wildcards aren’t supported.'
    )
  }
  if (error.startsWith('Alias command')) {
    return t('settings.agents.aliases.errorCommand', 'Enter a command up to 2,048 characters.')
  }
  if (error.startsWith('An alias with this ID')) {
    return t('settings.agents.aliases.errorDuplicate', 'An alias with this name already exists.')
  }
  return error
}

function AgentAliasForm({
  alias,
  initialBaseAgent,
  existingAliases,
  cmdOverrides,
  elevated,
  saving,
  onSubmit
}: {
  alias?: AgentCommandAlias | null
  initialBaseAgent?: TuiAgent
  existingAliases: readonly AgentCommandAlias[]
  cmdOverrides?: Partial<Record<TuiAgent, string>>
  elevated: boolean
  saving: boolean
  onSubmit: (alias: AgentCommandAlias, apply: boolean) => Promise<string | null>
}): React.JSX.Element {
  const t = useTranslate()
  const catalog = getAgentCatalog()
  const [label, setLabel] = useState(alias?.label ?? '')
  const [baseAgent, setBaseAgent] = useState<TuiAgent>(
    alias?.baseAgent ?? initialBaseAgent ?? catalog[0].id
  )
  const [command, setCommand] = useState(alias?.command ?? '')
  const [error, setError] = useState<string | null>(null)
  const nameId = useId()
  const baseAgentId = useId()
  const commandId = useId()
  const commandHintId = useId()
  const errorId = useId()

  const existingOverride = cmdOverrides?.[baseAgent]?.trim() ?? ''
  const activeForBase = activeAgentCommandAlias(existingAliases, baseAgent, cmdOverrides ?? {})
  const replacesManualCommand = Boolean(
    existingOverride && !activeForBase && existingOverride !== command.trim()
  )

  const submit = (apply: boolean): void => {
    if (saving) {
      return
    }
    const result = validateAgentCommandAlias(
      { ...(alias ? { id: alias.id } : {}), label, baseAgent, command },
      existingAliases.filter((entry) => entry.id !== alias?.id),
      window.api.platform.get().platform
    )
    if (!result.ok) {
      setError(localizeValidationError(result.error, t))
      return
    }
    setError(null)
    void onSubmit(result.alias, apply).then((submitError) => {
      if (submitError) {
        setError(submitError)
      }
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {alias
            ? t('settings.agents.aliases.editTitle', 'Edit agent alias')
            : t('settings.agents.aliases.addTitle', 'Add agent alias')}
        </DialogTitle>
        <DialogDescription>
          {t(
            'settings.agents.aliases.dialogDescription',
            'Inherits the base agent’s icon, models, permissions, and Chat UI support.'
          )}
        </DialogDescription>
      </DialogHeader>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          submit(!alias)
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor={nameId} variant="dialog-field">
            {t('settings.agents.aliases.nameLabel', 'Name')}
          </Label>
          <Input
            id={nameId}
            autoFocus
            value={label}
            disabled={saving}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setLabel(event.target.value)
              if (error) {
                setError(null)
              }
            }}
            placeholder={t('settings.agents.aliases.namePlaceholder', 'Claude (wrapper)')}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={baseAgentId} variant="dialog-field">
            {t('settings.agents.aliases.baseAgentLabel', 'Base agent')}
          </Label>
          <Select
            value={baseAgent}
            disabled={saving}
            onValueChange={(next) => {
              if (isTuiAgent(next)) {
                setBaseAgent(next)
              }
            }}
          >
            <SelectTrigger id={baseAgentId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" className={elevated ? 'z-[140]' : undefined}>
              {catalog.map((entry) => (
                <SelectItem key={entry.id} value={entry.id}>
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <span className="inline-flex size-4 shrink-0 items-center justify-center [&_svg]:text-current">
                      <AgentVariantIcon agent={entry.id} size={14} />
                    </span>
                    <span className="truncate">{entry.label}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={commandId} variant="dialog-field">
            {t('settings.agents.aliases.commandLabel', 'Command')}
          </Label>
          <Input
            id={commandId}
            variant="code"
            spellCheck={false}
            value={command}
            disabled={saving}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={`${commandHintId}${error ? ` ${errorId}` : ''}`}
            onChange={(event) => {
              setCommand(event.target.value)
              if (error) {
                setError(null)
              }
            }}
            placeholder={t('settings.agents.aliases.commandPlaceholder', 'my-wrapper claude')}
          />
          <p id={commandHintId} className="text-2xs text-muted-foreground">
            {t(
              'settings.agents.aliases.commandHint',
              'Executable and arguments that replace the default command, e.g. a CLI wrapper followed by the subcommand.'
            )}
          </p>
        </div>
        {replacesManualCommand ? (
          <DialogWarning>
            {t(
              'settings.agents.aliases.replacesManualCommandDialog',
              'Saving and using this alias replaces the current custom command for {{agent}}.',
              { agent: getAgentLabel(baseAgent) }
            )}
          </DialogWarning>
        ) : null}
        {error ? <DialogError id={errorId}>{error}</DialogError> : null}
        <DialogFooter>
          <DialogCancel variant="ghost" />
          {alias ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => submit(true)}
              >
                {t('settings.agents.aliases.saveAndUse', 'Save & use')}
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {t('common.save', 'Save')}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => submit(false)}
              >
                {t('common.save', 'Save')}
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {t('settings.agents.aliases.saveAndUse', 'Save & use')}
              </Button>
            </>
          )}
        </DialogFooter>
      </form>
    </>
  )
}
