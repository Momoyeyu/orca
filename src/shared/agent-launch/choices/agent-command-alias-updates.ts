import {
  activeAgentCommandAlias,
  MAX_AGENT_COMMAND_ALIASES,
  normalizeAgentCommandAliases,
  validateAgentCommandAlias
} from '../catalog/agent-command-aliases'
import type {
  AgentLaunchSettingsMutation,
  AgentLaunchSettingsSource
} from './agent-launch-settings'

export function agentCommandMutationUpdates(
  settings: AgentLaunchSettingsSource,
  mutation: Extract<
    AgentLaunchSettingsMutation,
    { type: 'command' | 'alias-save' | 'alias-delete' | 'alias-unapply' }
  >,
  platform: NodeJS.Platform
): AgentLaunchSettingsSource {
  switch (mutation.type) {
    case 'command': {
      const commands = { ...settings.agentCmdOverrides }
      if (mutation.value.trim()) {
        commands[mutation.agent] = mutation.value.trim()
      } else {
        delete commands[mutation.agent]
      }
      return { agentCmdOverrides: commands }
    }
    case 'alias-save': {
      const existing = normalizeAgentCommandAliases(settings.agentAliases, platform)
      const requestedId = typeof mutation.alias?.id === 'string' ? mutation.alias.id.trim() : ''
      const validated = validateAgentCommandAlias(
        mutation.alias,
        existing.filter((entry) => entry.id !== requestedId),
        platform
      )
      if (!validated.ok) {
        throw new Error(validated.error)
      }
      const { alias } = validated
      const index = existing.findIndex((entry) => entry.id === alias.id)
      if (index === -1 && existing.length >= MAX_AGENT_COMMAND_ALIASES) {
        throw new Error(`You can save up to ${MAX_AGENT_COMMAND_ALIASES} agent aliases`)
      }
      const agentAliases = [...existing]
      const previous = index === -1 ? undefined : existing[index]
      if (previous) {
        agentAliases[index] = alias
      } else {
        agentAliases.push(alias)
      }
      const wasActive =
        previous !== undefined &&
        settings.agentCmdOverrides?.[previous.baseAgent]?.trim() === previous.command.trim()
      if (!mutation.apply && !wasActive) {
        return { agentAliases }
      }
      const commands = { ...settings.agentCmdOverrides }
      if (previous && wasActive && previous.baseAgent !== alias.baseAgent) {
        delete commands[previous.baseAgent]
      }
      commands[alias.baseAgent] = alias.command
      return { agentAliases, agentCmdOverrides: commands }
    }
    case 'alias-delete': {
      const existing = normalizeAgentCommandAliases(settings.agentAliases, platform)
      const target = existing.find((entry) => entry.id === mutation.id)
      if (!target) {
        return {}
      }
      const agentAliases = existing.filter((entry) => entry.id !== target.id)
      const commands = { ...settings.agentCmdOverrides }
      if (commands[target.baseAgent]?.trim() !== target.command.trim()) {
        return { agentAliases }
      }
      delete commands[target.baseAgent]
      return { agentAliases, agentCmdOverrides: commands }
    }
    case 'alias-unapply': {
      if (
        !activeAgentCommandAlias(settings.agentAliases, mutation.agent, settings.agentCmdOverrides)
      ) {
        return {}
      }
      const commands = { ...settings.agentCmdOverrides }
      delete commands[mutation.agent]
      return { agentCmdOverrides: commands }
    }
  }
}
