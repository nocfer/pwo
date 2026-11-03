/**
 * API SDK - Firebase-authenticated API client
 *
 * The authenticated request helper. Nothing calls the server any more;
 * ticket 09 deletes this file.
 */

import { auth } from '@/lib/firebase'

// Use global fetch — expo/fetch is for streaming (SSE) and has issues on iOS in Expo Go

// Configuration from environment
const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || ''
const API_TIMEOUT = parseInt(process.env.EXPO_PUBLIC_API_TIMEOUT || '30000', 10)
const API_ENABLED = process.env.EXPO_PUBLIC_API_ENABLED === 'true'

/**
 * API Error class for consistent error handling
 */
export class APIError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode?: number,
    public originalError?: unknown
  ) {
    super(message)
    this.name = 'APIError'
  }
}

/**
 * Get Firebase auth token for API requests
 *
 * Uses Firebase's built-in token caching. The token is only refreshed
 * when it expires (typically after 1 hour). This is more efficient than
 * forcing a refresh on every request.
 *
 * @param forceRefresh - Force token refresh (default: false)
 *                       Set to true only if you need a guaranteed fresh token
 */
async function getAuthToken(forceRefresh: boolean = false): Promise<string> {
  const user = auth.currentUser
  if (!user) {
    throw new APIError('NO_AUTH', 'User not authenticated')
  }

  try {
    const token = await user.getIdToken(forceRefresh)
    return token
  } catch (error) {
    throw new APIError(
      'TOKEN_ERROR',
      'Failed to get authentication token',
      undefined,
      error
    )
  }
}

/**
 * Make an authenticated API request
 */
async function request<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
    body?: unknown
    headers?: Record<string, string>
  } = {}
): Promise<T> {
  if (!API_ENABLED || !API_BASE_URL) {
    throw new APIError(
      'API_DISABLED',
      'API integration is disabled or not configured'
    )
  }

  const url = `${API_BASE_URL}${endpoint}`
  const method = options.method || 'GET'

  try {
    // Get auth token
    const token = await getAuthToken()

    // Prepare headers. Only declare a JSON content-type when we actually send
    // a body — a bodyless request (e.g. DELETE) with `Content-Type:
    // application/json` is rejected by the server's body parser with
    // "body cannot be empty when content-type is application/json".
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }

    // Prepare request options with timeout via AbortController
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT)

    const fetchOptions: Record<string, any> = {
      method,
      headers,
      signal: controller.signal
    }

    // Add body if provided (avoid null)
    if (options.body !== undefined) {
      fetchOptions.body = JSON.stringify(options.body)
    }

    // Make request
    let response: Response
    try {
      response = await fetch(url, fetchOptions as any)
    } finally {
      clearTimeout(timeoutId)
    }

    // Handle response
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new APIError(
        'HTTP_ERROR',
        errorData.message || `HTTP ${response.status}`,
        response.status
      )
    }

    // Parse and return response. DELETE and other endpoints may reply with
    // 204 No Content (or an otherwise empty body); calling .json() on that
    // throws a SyntaxError, so treat an empty body as undefined.
    if (response.status === 204) {
      return undefined as T
    }
    const text = await response.text()
    if (text.length === 0) {
      return undefined as T
    }
    return JSON.parse(text) as T
  } catch (error) {
    // Re-throw APIError as-is
    if (error instanceof APIError) {
      throw error
    }

    // Handle timeout
    if (error instanceof Error && error.name === 'AbortError') {
      throw new APIError('TIMEOUT', 'Request timeout', undefined, error)
    }

    // Handle network errors
    if (error instanceof TypeError) {
      throw new APIError(
        'NETWORK_ERROR',
        'Network request failed',
        undefined,
        error
      )
    }

    // Handle unknown errors
    throw new APIError(
      'UNKNOWN_ERROR',
      error instanceof Error ? error.message : 'Unknown error occurred',
      undefined,
      error
    )
  }
}

/**
 * Check if API is available and configured
 */
export function isAPIAvailable(): boolean {
  return API_ENABLED && Boolean(API_BASE_URL)
}
