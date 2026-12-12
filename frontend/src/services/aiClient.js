import { auth } from '../config/firebase';
import { parseApiError } from '../utils/parseApiError';

/**
 * Send a chat/completion request to the MentorX backend with the signed-in
 * user's Firebase ID token attached as a Bearer token.
 */
export async function requestAIChat({
  message,
  responseFormat = 'text',
  fallbackError = 'API Response not ok',
}) {
  const user = auth?.currentUser;
  if (!user || typeof user.getIdToken !== 'function') {
    throw new Error('Authentication required. Please sign in again.');
  }

  let token;
  try {
    token = await user.getIdToken();
  } catch {
    throw new Error('Your session has expired. Please sign in again.');
  }

  if (!token) {
    throw new Error('Authentication required. Please sign in again.');
  }

  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const body =
    responseFormat === 'json'
      ? JSON.stringify({ message, responseFormat: 'json' })
      : JSON.stringify({ message });

  const response = await fetch(`${apiUrl}/api/chat`, {
    method: 'POST',
    headers,
    body,
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response, fallbackError));
  }

  const data = await response.json();
  if (data.error) {
    throw new Error(data.error);
  }

  return data.reply;
}
