export function canUsePasskeys() {
  return (
    window.isSecureContext &&
    typeof window.PublicKeyCredential === 'function' &&
    typeof navigator.credentials?.get === 'function' &&
    typeof navigator.credentials?.create === 'function'
  )
}

export function passkeyMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : null
  switch (code) {
    case 'passkey_disabled':
      return '서버에서 패스키가 꺼져 있어요. 지금은 이메일로 로그인해 주세요.'
    case 'ERROR_INVALID_DOMAIN':
    case 'ERROR_INVALID_RP_ID':
      return '패스키를 등록한 사이트 주소에서 다시 시도해 주세요.'
    case 'webauthn_credential_exists':
    case 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED':
      return '이미 등록한 패스키예요. 다른 기기나 비밀번호 관리자를 선택해 주세요.'
    case 'webauthn_credential_not_found':
      return '계정에 등록되지 않은 패스키예요. 이메일로 로그인한 뒤 등록해 주세요.'
    case 'webauthn_challenge_expired':
    case 'webauthn_challenge_not_found':
      return '인증 시간이 지났어요. 다시 시도해 주세요.'
    case 'too_many_passkeys':
      return '등록 한도에 도달했어요. 사용하지 않는 패스키를 먼저 해제해 주세요.'
  }
  if (error instanceof Error && ['NotAllowedError', 'AbortError'].includes(error.name))
    return '인증을 취소했거나 사용할 수 있는 패스키가 없어요.'
  return '패스키 요청을 완료하지 못했어요. 연결 상태와 브라우저를 확인한 뒤 다시 시도해 주세요.'
}
