import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import { ChatStatusResponse } from '../api/types'
import {
  DEFAULT_DISABLED_CHAT_STATUS,
  DEFAULT_LOCAL_CHAT_STATUS,
  resolveChatCapabilities,
} from '../lib/chatCapabilities'

/**
 * Fetch and track SAES-AI capability status (`local`, `managed`, or `disabled`).
 *
 * - In default local/desktop mode (`multiuserMode === false`), falls back to
 *   full local mode so provider configuration remains available even while the
 *   AI server is starting up.
 * - In public web multi-user mode (`multiuserMode === true`), stays disabled
 *   silently unless `saes-ai` reports `enabled: true`.
 */
export function useChatCapabilities(apiOnline: boolean, multiuserMode: boolean) {
  const [chatStatus, setChatStatus] = useState<ChatStatusResponse>(() =>
    multiuserMode ? DEFAULT_DISABLED_CHAT_STATUS : DEFAULT_LOCAL_CHAT_STATUS
  )
  const [isLoaded, setIsLoaded] = useState(false)

  const refreshChatStatus = useCallback(async () => {
    try {
      const status = await apiClient.getChatStatus()
      setChatStatus(resolveChatCapabilities(status, multiuserMode))
    } catch {
      // Quietly fall back without noisy console errors (e.g. no-chatbot web profile)
      setChatStatus(resolveChatCapabilities(null, multiuserMode))
    } finally {
      setIsLoaded(true)
    }
  }, [multiuserMode])

  useEffect(() => {
    setChatStatus((prev) => {
      if (multiuserMode && prev.mode === 'local') {
        return DEFAULT_DISABLED_CHAT_STATUS
      }
      return prev
    })
    refreshChatStatus()
  }, [apiOnline, multiuserMode, refreshChatStatus])

  return {
    chatStatus,
    isChatStatusLoaded: isLoaded,
    refreshChatStatus,
  }
}
