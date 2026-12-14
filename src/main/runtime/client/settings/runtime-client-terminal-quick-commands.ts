import {
  applyTerminalQuickCommandMutation,
  type TerminalQuickCommandMutation
} from '../../../../shared/terminal/quick-commands/terminal-quick-commands'
import type { TerminalQuickCommand } from '../../../../shared/terminal/quick-commands/terminal-quick-command-types'
import type { RuntimeStore } from '../../construction/runtime-store-contract'

type QuickCommandStore = Pick<RuntimeStore, 'getSettings' | 'updateSettings'>

export function readTerminalQuickCommands(store: QuickCommandStore | null): TerminalQuickCommand[] {
  if (!store?.getSettings) {
    throw new Error('runtime_unavailable')
  }
  return store.getSettings().terminalQuickCommands ?? []
}

export function mutateTerminalQuickCommands(
  store: QuickCommandStore | null,
  mutation: TerminalQuickCommandMutation
): TerminalQuickCommand[] {
  if (!store?.getSettings || !store.updateSettings) {
    throw new Error('runtime_unavailable')
  }
  const next = applyTerminalQuickCommandMutation(readTerminalQuickCommands(store), mutation)
  store.updateSettings({ terminalQuickCommands: next }, { notifyListeners: true })
  return readTerminalQuickCommands(store)
}
