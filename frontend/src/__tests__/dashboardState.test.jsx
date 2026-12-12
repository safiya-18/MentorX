import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useLocalStorage } from '../hooks/useLocalStorage';
import DailyGoalCard from '../components/dashboard/DailyGoalCard';
import PomodoroTimer from '../components/timer/PomodoroTimer';
import Dashboard from '../pages/Dashboard';

jest.mock('react-confetti', () => () => <div data-testid="confetti" />);
jest.mock('react-markdown', () => ({ children }) => <div>{children}</div>);

function LocalStorageProbe({ storageKey, initialValue }) {
  const [val, setVal] = useLocalStorage(storageKey, initialValue);
  return (
    <div>
      <span data-testid="ls-value">{JSON.stringify(val)}</span>
      <button onClick={() => setVal({ count: (val.count || 0) + 1 })}>Increment</button>
    </div>
  );
}

describe('Phase 5.17 Dashboard state, hooks, and timer behavior', () => {
  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ reply: 'Mock insight' }),
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('useLocalStorage reads initial value, persists updates, and survives remount', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <LocalStorageProbe storageKey="testCounter" initialValue={{ count: 1 }} />
    );

    expect(screen.getByTestId('ls-value')).toHaveTextContent('{"count":1}');
    await user.click(screen.getByRole('button', { name: 'Increment' }));
    expect(screen.getByTestId('ls-value')).toHaveTextContent('{"count":2}');
    expect(JSON.parse(localStorage.getItem('testCounter'))).toEqual({ count: 2 });

    unmount();
    render(<LocalStorageProbe storageKey="testCounter" initialValue={{ count: 1 }} />);
    expect(screen.getByTestId('ls-value')).toHaveTextContent('{"count":2}');
  });

  test('DailyGoalCard resets stale-date goals safely and lets user set and complete a goal', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'dailyGoal',
      JSON.stringify({ text: 'Old Day Goal', completed: false, date: 'Thu Jan 01 1970' })
    );

    render(<DailyGoalCard />);

    // Stale goal should not be rendered as active; input form should appear without render loop
    expect(screen.queryByText('Old Day Goal')).not.toBeInTheDocument();
    const input = screen.getByPlaceholderText("What's your main focus today?");
    await user.type(input, 'Finish OS Deadlocks');
    await user.click(screen.getByRole('button', { name: 'Set Goal' }));

    expect(await screen.findByText('Finish OS Deadlocks')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /complete goal/i }));
    expect(await screen.findByText('Completed!')).toBeInTheDocument();
  });

  test('PomodoroTimer completes focus session cleanly and transitions to break mode', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    localStorage.setItem(
      'pomodoroState',
      JSON.stringify({ timeLeft: 2, mode: 'focus', isActive: false })
    );

    render(<PomodoroTimer />);
    expect(screen.getByText('00:02')).toBeInTheDocument();

    // Start timer
    const buttons = screen.getAllByRole('button');
    // buttons[0]=Focus, buttons[1]=Break, buttons[2]=Play/Pause
    await user.click(buttons[2]);

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    act(() => {
      jest.advanceTimersByTime(50);
    });

    // Transitions to 5-minute break mode (05:00)
    expect(screen.getByText('05:00')).toBeInTheDocument();
  });

  test('Dashboard persists toggled task state to localStorage across remounts', async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(screen.getByText('1 / 3 Done')).toBeInTheDocument();

    // Toggle first task ("Complete Data Structures Graph Theory Module")
    const taskText = screen.getByText('Complete Data Structures Graph Theory Module');
    const taskRow = taskText.closest('div').parentElement;
    const toggleBtn = taskRow.querySelector('button');
    await user.click(toggleBtn);

    expect(screen.getByText('2 / 3 Done')).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem('dashboardTasks'));
    expect(saved.find((t) => t.id === 1).completed).toBe(true);

    unmount();

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
    expect(screen.getByText('2 / 3 Done')).toBeInTheDocument();
  });
});
