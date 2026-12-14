import { useId, useState } from 'react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgentCommandAlias } from '../../../../../shared/agent-launch/catalog/agent-command-aliases'
import { useAgentLaunchFieldWrite } from './use-agent-launch-field-write'

export function AgentCommandOverrideInput({
  defaultCmd,
  cmdOverride,
  onSaveOverride,
  disabled = false,
  note,
  aliases,
  onApplyAlias
}: {
  defaultCmd: string
  cmdOverride: string | undefined
  onSaveOverride: (value: string) => void | Promise<void>
  disabled?: boolean
  note?: string
  aliases?: readonly AgentCommandAlias[]
  onApplyAlias?: (alias: AgentCommandAlias) => void | Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const draftSeed = cmdOverride ?? defaultCmd
  const [cmdDraft, setCmdDraft] = useState(draftSeed)
  const { pending, write } = useAgentLaunchFieldWrite()
  const noteId = useId()
  const resetCmd = (): void =>
    write(
      '',
      () => onSaveOverride(''),
      () => setCmdDraft(defaultCmd)
    )
  const commitCmd = (): void => {
    if (disabled || pending) {
      return
    }
    const trimmed = cmdDraft.trim()
    if (!trimmed || trimmed === defaultCmd) {
      resetCmd()
    } else {
      write(trimmed, () => onSaveOverride(trimmed))
    }
  }

  const commandLabel = t('auto.components.settings.AgentsPane.2e45ca29b6', 'Command')

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{commandLabel}</span>
      <div className="flex items-center gap-2">
        <Input
          aria-label={commandLabel}
          value={cmdDraft}
          disabled={disabled}
          readOnly={pending}
          onChange={(event) => setCmdDraft(event.target.value)}
          onBlur={commitCmd}
          onKeyDown={(event) => {
            if (disabled || pending) {
              return
            }
            if (event.key === 'Enter') {
              commitCmd()
              event.currentTarget.blur()
            }
            if (event.key === 'Escape') {
              setCmdDraft(draftSeed)
              event.currentTarget.blur()
            }
          }}
          placeholder={defaultCmd}
          spellCheck={false}
          aria-describedby={note ? noteId : undefined}
          variant="code"
          className="h-7 flex-1"
        />
        {cmdOverride && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={resetCmd}
            className="h-7 shrink-0 text-xs text-muted-foreground hover:text-foreground"
          >
            {t('auto.components.settings.AgentsPane.5200dac9da', 'Reset')}
          </Button>
        )}
      </div>
      {aliases?.length && onApplyAlias && !disabled ? (
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {aliases.map((alias) => {
            const selected = cmdOverride?.trim() === alias.command
            return (
              <button
                key={alias.id}
                type="button"
                disabled={pending}
                aria-pressed={selected}
                title={alias.command}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setCmdDraft(alias.command)
                  write(alias.command, () => onApplyAlias(alias))
                }}
                className={cn(
                  'inline-flex h-5 max-w-full items-center gap-1 rounded px-1.5 text-2xs leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
                  selected
                    ? 'bg-foreground/10 text-foreground'
                    : 'bg-muted text-foreground/80 hover:bg-accent hover:text-foreground'
                )}
              >
                <span className="truncate">{alias.label}</span>
              </button>
            )
          })}
        </div>
      ) : null}
      {note ? (
        <p id={noteId} className="text-2xs text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  )
}
