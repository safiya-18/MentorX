import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { parseApiError } from '../utils/parseApiError';
import Practice from '../pages/Practice';
import Mentor from '../pages/Mentor';

jest.mock('react-markdown', () => ({ children }) => <div>{children}</div>);

describe('AI request handling and WARNING-05 error propagation', () => {
  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('parseApiError extracts backend JSON error or returns fallback', async () => {
    const jsonErrorRes = {
      json: jest.fn().mockResolvedValue({ error: 'Message exceeds 8000 chars' }),
    };
    await expect(parseApiError(jsonErrorRes, 'Fallback')).resolves.toBe('Message exceeds 8000 chars');

    const badJsonRes = {
      json: jest.fn().mockRejectedValue(new Error('Invalid JSON')),
    };
    await expect(parseApiError(badJsonRes, 'Fallback')).resolves.toBe('Fallback');
  });

  test('Practice page sends responseFormat: json, strips code fences, and preserves backend errors', async () => {
    const user = userEvent.setup();

    // 1. Valid JSON wrapped in ```json fences
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        reply: '```json\n{"question":"What is a B-Tree?","options":["Tree","Graph","Heap","Stack"],"correctIndex":0,"explanation":"Balanced search tree."}\n```',
      }),
    });

    render(
      <MemoryRouter>
        <Practice />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /generate question/i }));

    expect(await screen.findByText('What is a B-Tree?')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"responseFormat":"json"'),
      })
    );

    // 2. Submit answer and verify explanation + feedback
    await user.click(screen.getByText('Tree'));
    await user.click(screen.getByRole('button', { name: /submit answer/i }));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();
    expect(screen.getByText(/Balanced search tree\./i)).toBeInTheDocument();

    // 3. Backend 502 error message is preserved via parseApiError (WARNING-05)
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'AI service returned an empty JSON response. Please try again.' }),
    });
    await user.click(screen.getByRole('button', { name: /next question/i }));
    expect(
      await screen.findByText('AI service returned an empty JSON response. Please try again.')
    ).toBeInTheDocument();
  });

  test('Practice page handles invalid JSON from AI gracefully', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ reply: '{not-valid-json' }),
    });

    render(
      <MemoryRouter>
        <Practice />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /generate question/i }));
    expect(
      await screen.findByText('The AI generated a malformed question. Please try again.')
    ).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  test('Mentor chat renders Markdown reply and handles network failure', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();

    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ reply: 'Start with **Normalization** today.' }),
    });

    render(
      <MemoryRouter>
        <Mentor />
      </MemoryRouter>
    );

    const input = screen.getByLabelText('Chat input');
    await user.type(input, 'What should I study?');
    await user.click(screen.getByLabelText('Send message'));

    await waitFor(() => {
      expect(screen.getByText(/Normalization/)).toBeInTheDocument();
    });

    // Network failure
    global.fetch.mockRejectedValueOnce(new Error('Network down'));
    await user.type(input, 'Follow up');
    await user.click(screen.getByLabelText('Send message'));

    expect(
      await screen.findByText(/Unable to reach the AI Mentor/i)
    ).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});
