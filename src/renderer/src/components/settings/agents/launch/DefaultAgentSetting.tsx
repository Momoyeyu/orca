import { useId } from 'react'
import { Sparkles, Terminal } from 'lucide-react'
import { getAgentLabel, type AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import { AgentVariantIcon } from '@/components/agent/icons/AgentVariantIcon'
import { useTranslate } from '@/i18n/use-translate'
import type { GlobalSettings } from '../../../../../../shared/settings/global-settings-types'
import {
  activeAgentCommandAlias,
  findAgentCommandAlias,
  type AgentCommandAlias
} from '../../../../../../shared/agent-launch/catalog/agent-command-aliases'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from '../../../ui/select'
import {
  DEFAULT_AGENT_AUTO_VALUE,
  DEFAULT_AGENT_BLANK_VALUE,
  defaultAgentAliasSelectValue,
  defaultTuiAgentToSelectValue,
  parseDefaultAgentAliasSelectValue,
  resolveDefaultAgentAliasOptions,
  resolveDefaultAgentSelectOptions,
  selectValueToDefaultTuiAgent
} from './default-agent-select-value'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'

const NO_ALIASES: readonly AgentCommandAlias[] = []

export type DefaultAgentSettingProps = {
  value: GlobalSettings['defaultTuiAgent'] | undefined
  loading?: boolean
  agents: readonly AgentCatalogEntry[]
  disabledTuiAgents?: readonly TuiAgent[] | null
  catalog?: readonly AgentCatalogEntry[]
  aliases?: readonly AgentCommandAlias[]
  cmdOverrides?: Partial<Record<TuiAgent, string>>
  onChange: (agent: GlobalSettings['defaultTuiAgent']) => void
  onApplyAlias?: (alias: AgentCommandAlias) => void
  onUnapplyAlias?: (agent: TuiAgent) => void
}

function DefaultAgentOptionLabel({
  icon,
  label
}: {
  icon: React.ReactNode
  label: string
}): React.JSX.Element {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className="inline-flex size-4 shrink-0 items-center justify-center [&_svg]:text-current">
        {icon}
      </span>
      <span className="truncate">{label}</span>
    </span>
  )
}

export function DefaultAgentSetting({
  value,
  loading = false,
  agents,
  disabledTuiAgents,
  catalog = agents,
  aliases = NO_ALIASES,
  cmdOverrides,
  onChange,
  onApplyAlias,
  onUnapplyAlias
}: DefaultAgentSettingProps): React.JSX.Element {
  const t = useTranslate()
  const labelId = useId()
  const title = t('settings.agents.defaultAgentTitle', 'Default agent')
  const selectedAgent = value && value !== 'blank' ? value : null
  const activeDefaultAlias = selectedAgent
    ? activeAgentCommandAlias(aliases, selectedAgent, cmdOverrides ?? {})
    : undefined
  // Select the alias item while its command is active so picking the stock agent fires a change and unapplies it.
  const selectValue = activeDefaultAlias
    ? defaultAgentAliasSelectValue(activeDefaultAlias.id)
    : defaultTuiAgentToSelectValue(value)
  const options = resolveDefaultAgentSelectOptions({
    installedAgents: agents,
    disabledTuiAgents,
    savedDefault: value,
    catalog
  })
  const aliasOptions = resolveDefaultAgentAliasOptions({
    aliases,
    disabledTuiAgents,
    activeAlias: activeDefaultAlias
  })
  const selectedOverride = selectedAgent ? cmdOverrides?.[selectedAgent]?.trim() : ''
  const manualOverrideForSelected =
    selectedAgent && selectedOverride && !activeDefaultAlias && aliasOptions.length > 0
      ? selectedAgent
      : null

  const handleValueChange = (next: string): void => {
    const aliasId = parseDefaultAgentAliasSelectValue(next)
    if (aliasId) {
      const alias = findAgentCommandAlias(aliases, aliasId)
      if (alias) {
        onApplyAlias?.(alias)
        onChange(alias.baseAgent)
      }
      return
    }
    const agent = selectValueToDefaultTuiAgent(next)
    if (agent && agent !== 'blank') {
      if (activeAgentCommandAlias(aliases, agent, cmdOverrides ?? {})) {
        onUnapplyAlias?.(agent)
      }
    }
    onChange(agent)
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h3 id={labelId} className="text-sm font-semibold">
        {title}
      </h3>
      <Select
        value={loading ? '' : selectValue}
        disabled={loading}
        onValueChange={handleValueChange}
      >
        <SelectTrigger size="sm" aria-labelledby={labelId} className="w-60 max-w-full">
          {loading ? <span className="h-4" /> : <SelectValue />}
        </SelectTrigger>
        <SelectContent position="popper" align="end">
          <SelectItem value={DEFAULT_AGENT_AUTO_VALUE}>
            <DefaultAgentOptionLabel
              icon={<Sparkles className="size-3.5" />}
              label={t('settings.agents.defaultAgentAuto', 'Auto')}
            />
          </SelectItem>
          <SelectItem value={DEFAULT_AGENT_BLANK_VALUE}>
            <DefaultAgentOptionLabel
              icon={<Terminal className="size-3.5" />}
              label={t('auto.components.agent.AgentCombobox.986f946354', 'Blank Terminal')}
            />
          </SelectItem>
          {options.length > 0 ? <SelectSeparator /> : null}
          {options.map((agent) => (
            <SelectItem key={agent.id} value={agent.id}>
              <DefaultAgentOptionLabel
                icon={<AgentVariantIcon agent={agent.id} size={14} />}
                label={agent.label}
              />
            </SelectItem>
          ))}
          {aliasOptions.length > 0 ? (
            <>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel>
                  {t('settings.agents.aliases.groupLabel', 'Agent aliases')}
                </SelectLabel>
                {aliasOptions.map((alias) => {
                  const baseLabel = getAgentLabel(alias.baseAgent)
                  return (
                    <SelectItem
                      key={alias.id}
                      value={defaultAgentAliasSelectValue(alias.id)}
                      description={t(
                        'settings.agents.aliases.baseAgentHint',
                        'Alias for {{agent}}',
                        {
                          agent: baseLabel
                        }
                      )}
                    >
                      <DefaultAgentOptionLabel
                        icon={<AgentVariantIcon agent={alias.baseAgent} size={14} />}
                        label={`${baseLabel} · ${alias.label}`}
                      />
                    </SelectItem>
                  )
                })}
              </SelectGroup>
            </>
          ) : null}
        </SelectContent>
      </Select>
      {manualOverrideForSelected ? (
        <p className="basis-full text-2xs text-muted-foreground">
          {t(
            'settings.agents.aliases.replacesManualCommand',
            'Picking an alias replaces the custom command for {{agent}}.',
            { agent: getAgentLabel(manualOverrideForSelected) }
          )}
        </p>
      ) : null}
    </div>
  )
}
