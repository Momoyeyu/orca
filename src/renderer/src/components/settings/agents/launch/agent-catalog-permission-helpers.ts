import type { Translate } from '@/i18n/use-translate'
import type { AgentLaunchSettingsMutation } from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import {
  agentChatPermissionModes,
  savedChatPermissionMode
} from '../../../../../../shared/agent-launch/permissions/agent-chat-permission-support'
import {
  agentPermissionArgs,
  agentPermissionHasTerminalChoice,
  agentPermissionChoices,
  resolveAgentPermission,
  type AgentPermissionChoice,
  type AgentPermissionSettings
} from '../../../../../../shared/agent-launch/permissions/tui-agent-permission-choice'
import { agentArgsSetPermission } from '../../../../../../shared/agent-launch/permissions/agent-permission-args'
import { liftAgentPermissionArgs } from '../../../../../../shared/agent-launch/permissions/tui-agent-permission-lift'
import type { AgentPermissionChoiceRow } from '../../../agent/launch-settings/agent-permission-choice-row'
import { toastLiftedAgentPermission } from './agent-permission-lift-toast'

export function buildAgentPermissionChoiceRow({
  agent,
  permissionSettings,
  userArgs,
  chatOwnSupported,
  onSelect
}: {
  agent: TuiAgent
  permissionSettings: AgentPermissionSettings | null
  userArgs: Partial<Record<TuiAgent, string>> | undefined
  chatOwnSupported: boolean
  onSelect: (choice: AgentPermissionChoice | 'default') => void
}): AgentPermissionChoiceRow | undefined {
  const choices = agentPermissionChoices(agent)
  if (!permissionSettings || choices.length < 2) {
    return undefined
  }
  const resolved = resolveAgentPermission(agent, permissionSettings)
  const chatSupport = agentChatPermissionModes(agent)
  return {
    choices,
    chatOwnSupported,
    ...resolved,
    terminalChoice: agentPermissionHasTerminalChoice(agent, resolved.choice)
      ? resolved.choice
      : 'own',
    chatChoice:
      chatSupport && resolved.choice !== 'own'
        ? savedChatPermissionMode(chatSupport, resolved.choice)
        : null,
    defaultChoice: resolveAgentPermission(agent, {
      agentPermissionDefault: permissionSettings.agentPermissionDefault
    }).choice,
    onSelect,
    flag: agentPermissionArgs(agent, resolved.choice),
    argsSetPermission: agentArgsSetPermission(agent, userArgs?.[agent])
  }
}

export async function saveUserArgsWithLiftToast({
  agent,
  label,
  value,
  mutate,
  chatPermissionsSupported,
  t
}: {
  agent: TuiAgent
  label: string
  value: string
  mutate: (mutation: AgentLaunchSettingsMutation) => Promise<void>
  chatPermissionsSupported: boolean
  t: Translate
}): Promise<void> {
  const lifted = liftAgentPermissionArgs(agent, value)
  await mutate({ type: 'user-arguments', agent, value })
  if (lifted.choice) {
    toastLiftedAgentPermission({ agent, label, choice: lifted.choice, chatPermissionsSupported, t })
  }
}
