function isLoginRequest(path) {
  return /^\/api\/auth\/login(?:\?|$)/.test(path)
}

function fallbackMessage(path, status) {
  if (isLoginRequest(path)) {
    if (status === 401) return 'Invalid email or password for this account type.'
    if (status >= 500) return 'Sign in is temporarily unavailable. Please try again shortly.'
    return 'We could not complete sign in. Please try again.'
  }
  if (status >= 500) return 'The service is temporarily unavailable. Please try again shortly.'
  return 'The request could not be completed. Please try again.'
}

function safeResponseMessage(payload) {
  const message = payload?.error
  if (typeof message !== 'string') return ''
  const trimmed = message.trim()
  if (!trimmed || trimmed.length > 300) return ''
  if (/(?:^|\n)\s*at\s+[\w.$]+\s*\(|^(?:Error|TypeError|ReferenceError|SyntaxError|RangeError|ValidationError|CastError|Mongo\w*Error)\b|(?:node_modules|server)[\\/][^\s:]+:\d+/i.test(trimmed)) {
    return ''
  }
  return trimmed
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  let response
  try {
    response = await fetch(path, { ...options, headers, credentials: 'same-origin' })
  } catch {
    throw new Error('The service could not be reached. Check your connection and try again.')
  }
  if (response.status === 204) return null

  let responseText
  try {
    responseText = await response.text()
  } catch {
    throw new Error(fallbackMessage(path, response.status))
  }
  let payload
  if (responseText.trim()) {
    try {
      payload = JSON.parse(responseText)
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      throw new Error(fallbackMessage(path, response.status))
    }
  } else {
    throw new Error(fallbackMessage(path, response.status))
  }

  if (!response.ok) {
    const requestError = new Error(safeResponseMessage(payload) || fallbackMessage(path, response.status))
    requestError.status = response.status
    throw requestError
  }
  return payload
}
