import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PostSessionFeedback from '../components/practice/PostSessionFeedback';

describe('PostSessionFeedback', () => {
  test('renders nothing when feedback is null', () => {
    const { container } = render(<PostSessionFeedback feedback={null} onSelectNextTopic={jest.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  test('renders session stats and triggers onSelectNextTopic when suggested topic clicked', async () => {
    const user = userEvent.setup();
    const onSelectNextTopic = jest.fn();

    render(
      <PostSessionFeedback
        feedback={{
          message: 'Good session — 2/2 correct (100%) on DBMS.',
          sessionAccuracy: 100,
          answeredCount: 2,
          correctCount: 2,
          nextDifficultyAdvice: { level: 'Hard' },
          nextTopicAdvice: { topic: 'Computer Networks', reason: 'Needs review' },
        }}
        onSelectNextTopic={onSelectNextTopic}
      />
    );

    expect(screen.getByText(/Good session/i)).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('Hard')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Computer Networks' }));
    expect(onSelectNextTopic).toHaveBeenCalledWith('Computer Networks');
  });
});
