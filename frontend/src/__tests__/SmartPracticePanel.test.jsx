import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SmartPracticePanel from '../components/practice/SmartPracticePanel';

describe('SmartPracticePanel', () => {
  test('renders onboarding message when history is insufficient', () => {
    render(
      <SmartPracticePanel
        intelligence={{
          hasEnoughHistory: false,
          totalAttempts: 2,
          overallAccuracy: 50,
          nextBestTopic: null,
          adaptiveDifficulty: { level: 'Medium', reason: 'Starting' },
          mistakePatterns: [],
        }}
        selectedTopic="General GATE Practice"
        onSelectTopic={jest.fn()}
      />
    );

    expect(screen.getByText(/Smart Practice Intelligence/i)).toBeInTheDocument();
    expect(screen.getByText(/Only 2 attempts recorded/i)).toBeInTheDocument();
  });

  test('renders full intelligence panel and triggers onSelectTopic', async () => {
    const user = userEvent.setup();
    const onSelectTopic = jest.fn();

    render(
      <SmartPracticePanel
        intelligence={{
          hasEnoughHistory: true,
          totalAttempts: 6,
          overallAccuracy: 50,
          nextBestTopic: {
            topic: 'Operating Systems',
            reason: 'Low recent accuracy.',
          },
          adaptiveDifficulty: {
            level: 'Easy',
            reason: 'Reinforce fundamentals first.',
          },
          mistakePatterns: [
            {
              topic: 'Operating Systems',
              pattern: 'Only 33% accuracy across 3 attempts.',
              suggestion: 'Review core concepts before more practice.',
              severity: 'high',
            },
          ],
        }}
        selectedTopic="General GATE Practice"
        onSelectTopic={onSelectTopic}
      />
    );

    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Easy')).toBeInTheDocument();
    expect(screen.getByText('Detected Patterns')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Practice This/i }));
    expect(onSelectTopic).toHaveBeenCalledWith('Operating Systems');
  });
});
