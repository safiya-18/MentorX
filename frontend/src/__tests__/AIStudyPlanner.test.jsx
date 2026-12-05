import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AIStudyPlanner from '../components/planner/AIStudyPlanner';

describe('AIStudyPlanner', () => {
  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders empty state and generates structured study plan on click', async () => {
    const user = userEvent.setup();
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        reply: JSON.stringify({
          overview: 'Focus on core DBMS and OS today.',
          todayPriorities: [
            { topic: 'B+ Trees', priority: 'High', duration: '2 hours', reason: 'High GATE weightage' },
          ],
          revisionRecommendations: [
            { topic: 'Deadlocks', reason: 'Recently marked weak' },
          ],
          practiceRecommendations: [
            { topic: 'SQL Joins', reason: 'Build query speed' },
          ],
        }),
      }),
    });

    render(<AIStudyPlanner />);
    expect(screen.getByText('No Plan Generated')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /generate plan/i }));

    expect(await screen.findByText('Focus on core DBMS and OS today.')).toBeInTheDocument();
    expect(screen.getByText('B+ Trees')).toBeInTheDocument();
    expect(screen.getByText('Deadlocks')).toBeInTheDocument();
    expect(screen.getByText('SQL Joins')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        body: expect.stringContaining('"responseFormat":"json"'),
      })
    );
  });

  test('preserves backend error message on non-OK response', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Message exceeds the maximum allowed length of 8000 characters.' }),
    });

    render(<AIStudyPlanner />);
    await user.click(screen.getByRole('button', { name: /generate plan/i }));

    expect(
      await screen.findByText('Message exceeds the maximum allowed length of 8000 characters.')
    ).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});
