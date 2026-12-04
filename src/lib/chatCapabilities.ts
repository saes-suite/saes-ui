import { ChatStatusResponse } from '../api/types'

export const DEFAULT_LOCAL_CHAT_STATUS: ChatStatusResponse = {
  enabled: true,
  mode: 'local',
  allow_provider_config: true,
  multiuser_mode: false,
}

export const DEFAULT_DISABLED_CHAT_STATUS: ChatStatusResponse = {
  enabled: false,
  mode: 'disabled',
  allow_provider_config: false,
  multiuser_mode: true,
  reason: 'AI assistant is not configured for this deployment.',
}

/**
 * Normalize backend `/api/v1/chat/status` responses and fallback behavior when
 * `saes-ai` is unavailable or intentionally omitted in web deployments.
 */
export function resolveChatCapabilities(
  remoteStatus: ChatStatusResponse | null,
  multiuserMode: boolean
): ChatStatusResponse {
  if (remoteStatus) {
    return {
      enabled: Boolean(remoteStatus.enabled),
      mode: remoteStatus.mode,
      allow_provider_config: Boolean(remoteStatus.allow_provider_config),
      multiuser_mode: remoteStatus.multiuser_mode ?? multiuserMode,
      provider: remoteStatus.provider ?? null,
      model: remoteStatus.model ?? null,
      reason: remoteStatus.reason ?? null,
    }
  }

  return multiuserMode ? DEFAULT_DISABLED_CHAT_STATUS : DEFAULT_LOCAL_CHAT_STATUS
}
