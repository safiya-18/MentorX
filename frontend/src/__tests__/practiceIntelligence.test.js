import {
  loadPracticeHistory,
  loadAnalyticsReport,
  aggregateByTopic,
  topicAccuracy,
  recentAccuracy,
  computeNextBestTopic,
  computeAdaptiveDifficulty,
  detectMistakePatterns,
  computePostSessionFeedback,
  computePracticeIntelligence,
} from '../utils/practiceIntelligence';

describe('practiceIntelligence utilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('loadPracticeHistory and loadAnalyticsReport handle missing and invalid JSON safely', () => {
    expect(loadPracticeHistory()).toEqual([]);
    expect(loadAnalyticsReport()).toBeNull();

    localStorage.setItem('practiceHistory', '{bad-json');
    localStorage.setItem('aiAnalyticsReport', 'not-json');
    expect(loadPracticeHistory()).toEqual([]);
    expect(loadAnalyticsReport()).toBeNull();

    localStorage.setItem('practiceHistory', JSON.stringify({ notAnArray: true }));
    expect(loadPracticeHistory()).toEqual([]);
  });

  test('aggregateByTopic, topicAccuracy, and recentAccuracy compute metrics accurately', () => {
    const history = [
      { topic: 'DBMS', isCorrect: true },
      { topic: 'DBMS', isCorrect: false },
      { topic: 'DBMS', isCorrect: true },
      { topic: 'OS', isCorrect: false },
    ];

    const map = aggregateByTopic(history);
    expect(topicAccuracy(map.DBMS)).toBe(67);
    expect(topicAccuracy(map.OS)).toBe(0);
    expect(topicAccuracy({ total: 0, correct: 0 })).toBe(0);
    expect(recentAccuracy(map.DBMS, 2)).toBe(50);
    expect(recentAccuracy(null)).toBeNull();
  });

  test('computeNextBestTopic prioritizes analytics weak topics, then history, then planner', () => {
    const analytics = {
      topicPerformance: [
        { topic: 'OS - Deadlocks', status: 'Weak', accuracy: '40%', attempts: 5 },
        { topic: 'DBMS - Normalization', status: 'Weak', accuracy: '20%', attempts: 4 },
      ],
    };
    const fromAnalytics = computeNextBestTopic([], analytics);
    expect(fromAnalytics).toMatchObject({
      topic: 'DBMS - Normalization',
      source: 'analytics',
    });

    const history = [
      { topic: 'CN - TCP', isCorrect: false },
      { topic: 'CN - TCP', isCorrect: false },
      { topic: 'CN - TCP', isCorrect: true },
    ];
    const fromHistory = computeNextBestTopic(history, null);
    expect(fromHistory).toMatchObject({
      topic: 'CN - TCP',
      source: 'history',
    });

    localStorage.setItem(
      'studySessions',
      JSON.stringify([
        { subject: 'TOC', topic: 'DFA', status: 'Pending', priority: 'High', date: '2026-12-06' },
      ])
    );
    const fromPlanner = computeNextBestTopic([], null);
    expect(fromPlanner).toMatchObject({
      topic: 'TOC - DFA',
      source: 'planner',
    });
  });

  test('computeAdaptiveDifficulty adjusts Easy / Medium / Hard based on accuracy', () => {
    expect(computeAdaptiveDifficulty([], 'DBMS').level).toBe('Medium');

    const hardHistory = [
      { topic: 'DBMS', isCorrect: true },
      { topic: 'DBMS', isCorrect: true },
      { topic: 'DBMS', isCorrect: true },
    ];
    expect(computeAdaptiveDifficulty(hardHistory, 'DBMS').level).toBe('Hard');

    const easyHistory = [
      { topic: 'DBMS', isCorrect: false },
      { topic: 'DBMS', isCorrect: false },
      { topic: 'DBMS', isCorrect: true },
    ];
    expect(computeAdaptiveDifficulty(easyHistory, 'DBMS').level).toBe('Easy');

    const mediumHistory = [
      { topic: 'DBMS', isCorrect: true },
      { topic: 'DBMS', isCorrect: true },
      { topic: 'DBMS', isCorrect: false },
      { topic: 'DBMS', isCorrect: false },
    ];
    expect(computeAdaptiveDifficulty(mediumHistory, 'DBMS').level).toBe('Medium');
  });

  test('detectMistakePatterns flags consistently low accuracy with high severity', () => {
    const history = [
      { topic: 'OS', isCorrect: false },
      { topic: 'OS', isCorrect: false },
      { topic: 'OS', isCorrect: true },
    ];
    const patterns = detectMistakePatterns(history);
    expect(patterns).toHaveLength(1);
    expect(patterns[0]).toMatchObject({
      topic: 'OS',
      severity: 'high',
    });
  });

  test('computePostSessionFeedback and computePracticeIntelligence handle empty and full states', () => {
    expect(computePostSessionFeedback({ topic: 'OS', answeredCount: 0, correctCount: 0 }, [])).toBeNull();

    const feedback = computePostSessionFeedback(
      { topic: 'OS', answeredCount: 2, correctCount: 2 },
      [
        { topic: 'OS', isCorrect: true },
        { topic: 'OS', isCorrect: true },
        { topic: 'OS', isCorrect: true },
      ]
    );
    expect(feedback.sessionAccuracy).toBe(100);
    expect(feedback.message).toMatch(/Perfect session/i);

    const emptyIntel = computePracticeIntelligence('General GATE Practice');
    expect(emptyIntel.hasEnoughHistory).toBe(false);
    expect(emptyIntel.overallAccuracy).toBeNull();
  });
});
