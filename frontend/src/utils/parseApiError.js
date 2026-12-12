/**
 * Extract a backend `{ error }` message from a non-OK fetch Response,
 * falling back to `fallbackMessage` if the body is not valid JSON.
 */
export async function parseApiError(response, fallbackMessage = 'Request failed. Please try again.') {
  try {
    const errData = await response.json();
    if (errData?.error && typeof errData.error === 'string') {
      return errData.error;
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return fallbackMessage;
}
