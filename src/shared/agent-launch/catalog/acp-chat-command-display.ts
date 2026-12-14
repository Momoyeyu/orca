import type { TuiAgent } from './tui-agent'

export type AcpChatCommandSpec = {
  readonly command: string
  readonly args: readonly string[]
}

// Stock ACP server commands; Antigravity and Kiro honor explicit agentCmdOverrides (wrapper + prefixArgs).
export const ACP_CHAT_LAUNCH_COMMANDS = {
  dsh: { command: 'dsh', args: ['--profile', 'acp'] },
  antigravity: { command: 'agy', args: ['acp'] },
  kiro: { command: 'kiro-cli', args: ['acp', '--agent-engine', 'v3', '--auth-method', 'cli'] }
} as const satisfies Partial<Record<TuiAgent, AcpChatCommandSpec>>

/** Only DSH's ACP spec sets `ignoreAgentCommandSetting`: terminal `dsh-tui` is not the `dsh` ACP server. */
export function acpChatCommandIgnoringTerminal(agent: TuiAgent): string | undefined {
  if (agent !== 'dsh') {
    return undefined
  }
  const { command, args } = ACP_CHAT_LAUNCH_COMMANDS.dsh
  return [command, ...args].join(' ')
}
