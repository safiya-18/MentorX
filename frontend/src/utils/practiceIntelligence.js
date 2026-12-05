/**
 * Phase 5.15 — Smart Practice Intelligence
 *
 * Pure utility module: computes adaptive recommendations from real localStorage data.
 * No AI calls — pure deterministic logic on actual practice history.
 * All functions are defensively coded and return safe defaults if data is missing.
 */

// ---------- helpers ----------

/**
 * Parse a practiceHistory array safely from localStorage.
 * Returns an empty array if the data is missing or invalid.
 */
export function loadPracticeHistory() {
  try {
    const raw = localStorage.getItem('practiceHistory');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Parse the aiAnalyticsReport safely.
 * Returns null if missing or invalid.
 */
export function loadAnalyticsReport() {
  try {
    const raw = localStorage.getItem('aiAnalyticsReport');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

// Minimum number of attempts before we draw conclusions about a topic.
const MIN_ATTEMPTS_FOR_INSIGHT = 3;

// How many recent attempts to consider for "recent performance" calculations.
const RECENT_WINDOW = 10;

// Accuracy thresholds (percentage)
const ACCURACY_POOR = 40;   // ≤ this → weak
const ACCURACY_MIXED = 65;  // ≤ this → moderate
// > ACCURACY_MIXED → strong

// ---------- core analysis ----------

/**
 * Aggregate practice history by topic.
 * Returns: { [topic]: { total, correct, recent: attempt[] } }
 */
export function aggregateByTopic(history) {
  const map = {};
  history.forEach(attempt => {
    const t = attempt.topic || 'Unknown';
    if (!map[t]) {
      map[t] = { topic: t, total: 0, correct: 0, recent: [] };
    }
    map[t].total++;
    if (attempt.isCorrect) map[t].correct++;
  });

  // Attach the last RECENT_WINDOW attempts per topic for recency analysis
  const recentHistory = history.slice(-50); // last 50 overall
  recentHistory.forEach(attempt => {
    const t = attempt.topic || 'Unknown';
    if (map[t]) {
      map[t].recent.push(attempt);
    }
  });

  return map;
}

/**
 * Compute accuracy percentage for a topic entry.
 */
export function topicAccuracy(entry) {
  if (!entry || entry.total === 0) return 0;
  return Math.round((entry.correct / entry.total) * 100);
}

/**
 * Compute accuracy for only the most recent N attempts of a topic.
 */
export function recentAccuracy(entry, n = 5) {
  if (!entry || !entry.recent || entry.recent.length === 0) return null;
  const slice = entry.recent.slice(-n);
  if (slice.length === 0) return null;
  const correct = slice.filter(a => a.isCorrect).length;
  return Math.round((correct / slice.length) * 100);
}

// ---------- 1. NEXT BEST TOPIC ----------

/**
 * Determine the best topic for the student to practice next.
 *
 * Priority order:
 * 1. Analytics-flagged weak topics (status === 'Weak')
 * 2. Topics with lowest accuracy in practice history (min MIN_ATTEMPTS_FOR_INSIGHT)
 * 3. Topics practiced least recently (staleness)
 *
 * Returns: { topic, reason, source } or null if insufficient data
 */
export function computeNextBestTopic(history, analyticsReport) {
  const topicMap = aggregateByTopic(history);

  // 1. Check analytics weak topics first
  if (analyticsReport?.topicPerformance?.length > 0) {
    const weak = analyticsReport.topicPerformance
      .filter(t => t.status === 'Weak')
      .sort((a, b) => {
        const accA = parseInt(String(a.accuracy).replace(/\D/g, '')) || 0;
        const accB = parseInt(String(b.accuracy).replace(/\D/g, '')) || 0;
        return accA - accB; // lowest accuracy first
      });

    if (weak.length > 0) {
      const top = weak[0];
      return {
        topic: top.topic,
        reason: `Analytics shows ${top.accuracy} accuracy on this topic after ${top.attempts} attempts.`,
        source: 'analytics',
      };
    }
  }

  // 2. Low accuracy from practice history (with sufficient data)
  const eligibleTopics = Object.values(topicMap).filter(
    t => t.total >= MIN_ATTEMPTS_FOR_INSIGHT
  );

  if (eligibleTopics.length > 0) {
    const sorted = eligibleTopics.sort((a, b) => topicAccuracy(a) - topicAccuracy(b));
    const worst = sorted[0];
    const acc = topicAccuracy(worst);
    if (acc <= ACCURACY_MIXED) {
      return {
        topic: worst.topic,
        reason: `${acc}% accuracy across ${worst.total} attempts — needs focused practice.`,
        source: 'history',
      };
    }
  }

  // 3. Least recently practiced topic from planner
  try {
    const sessionsRaw = localStorage.getItem('studySessions');
    if (sessionsRaw) {
      const sessions = JSON.parse(sessionsRaw);
      const pending = sessions.filter(s => s.status !== 'Completed' && s.topic);
      if (pending.length > 0) {
        const sorted = pending.sort((a, b) => new Date(a.date) - new Date(b.date));
        const next = sorted[0];
        return {
          topic: `${next.subject} - ${next.topic}`,
          reason: `Pending planner session: "${next.topic}" (${next.priority} priority).`,
          source: 'planner',
        };
      }
    }
  } catch {
    // ignore
  }

  return null; // not enough data
}

// ---------- 2. ADAPTIVE DIFFICULTY ----------

/**
 * Recommend practice difficulty based on recent performance.
 *
 * Returns: { level: 'Easy' | 'Medium' | 'Hard', reason: string }
 */
export function computeAdaptiveDifficulty(history, selectedTopic) {
  if (!history || history.length < MIN_ATTEMPTS_FOR_INSIGHT) {
    return { level: 'Medium', reason: 'Not enough history — starting at Medium difficulty.' };
  }

  // Use topic-specific history if available, else overall recent
  const topicAttempts = history
    .filter(a => a.topic === selectedTopic)
    .slice(-RECENT_WINDOW);

  const windowAttempts =
    topicAttempts.length >= MIN_ATTEMPTS_FOR_INSIGHT
      ? topicAttempts
      : history.slice(-RECENT_WINDOW);

  if (windowAttempts.length < MIN_ATTEMPTS_FOR_INSIGHT) {
    return { level: 'Medium', reason: 'Not enough recent history — using Medium difficulty.' };
  }

  const correct = windowAttempts.filter(a => a.isCorrect).length;
  const acc = Math.round((correct / windowAttempts.length) * 100);

  if (acc > ACCURACY_MIXED) {
    return {
      level: 'Hard',
      reason: `Strong recent accuracy (${acc}%) — increasing difficulty to challenge you further.`,
    };
  } else if (acc <= ACCURACY_POOR) {
    return {
      level: 'Easy',
      reason: `Low recent accuracy (${acc}%) — recommend easier questions or revision first.`,
    };
  } else {
    return {
      level: 'Medium',
      reason: `Mixed accuracy (${acc}%) — maintaining Medium difficulty for steady improvement.`,
    };
  }
}

// ---------- 3. MISTAKE PATTERN DETECTION ----------

/**
 * Detect repeated mistake patterns in practice history.
 *
 * Returns an array of { topic, pattern, suggestion } objects.
 * Empty array if no significant patterns found.
 */
export function detectMistakePatterns(history) {
  if (!history || history.length < MIN_ATTEMPTS_FOR_INSIGHT) return [];

  const topicMap = aggregateByTopic(history);
  const patterns = [];

  Object.values(topicMap).forEach(entry => {
    if (entry.total < MIN_ATTEMPTS_FOR_INSIGHT) return;

    const overallAcc = topicAccuracy(entry);
    const recent = recentAccuracy(entry, 5);

    // Pattern 1: Consistently low accuracy
    if (overallAcc <= ACCURACY_POOR) {
      patterns.push({
        topic: entry.topic,
        pattern: `Only ${overallAcc}% accuracy across ${entry.total} attempts.`,
        suggestion: 'Review core concepts before more practice.',
        severity: 'high',
      });
    }
    // Pattern 2: Recent decline despite history
    else if (recent !== null && recent < overallAcc - 20 && entry.total >= 5) {
      patterns.push({
        topic: entry.topic,
        pattern: `Recent accuracy (${recent}%) has declined from overall (${overallAcc}%).`,
        suggestion: 'You may have drifted — revisit this topic soon.',
        severity: 'medium',
      });
    }
    // Pattern 3: Repeated attempts but stuck at moderate accuracy
    else if (entry.total >= 8 && overallAcc > ACCURACY_POOR && overallAcc <= ACCURACY_MIXED) {
      patterns.push({
        topic: entry.topic,
        pattern: `${entry.total} attempts but accuracy stuck at ${overallAcc}%.`,
        suggestion: 'Try a different study approach — practice with explanations.',
        severity: 'medium',
      });
    }
  });

  // Sort: high severity first, then by lowest accuracy
  patterns.sort((a, b) => {
    if (a.severity === 'high' && b.severity !== 'high') return -1;
    if (b.severity === 'high' && a.severity !== 'high') return 1;
    return 0;
  });

  return patterns.slice(0, 4); // cap at 4 patterns shown
}

// ---------- 4. POST-PRACTICE FEEDBACK ----------

/**
 * Generate post-session feedback from the current session's state.
 * Uses only real data — does not call AI.
 *
 * sessionResult: { topic, answeredCount, correctCount }
 * history: full practiceHistory array
 *
 * Returns: { message, nextDifficultyAdvice, nextTopicAdvice } or null
 */
export function computePostSessionFeedback(sessionResult, history) {
  const { topic, answeredCount, correctCount } = sessionResult;
  if (!answeredCount || answeredCount === 0) return null;

  const sessionAcc = Math.round((correctCount / answeredCount) * 100);

  const message =
    sessionAcc === 100
      ? `Perfect session! All ${answeredCount} answers correct on ${topic}.`
      : sessionAcc >= 70
      ? `Good session — ${correctCount}/${answeredCount} correct (${sessionAcc}%) on ${topic}.`
      : sessionAcc >= 40
      ? `Mixed session — ${correctCount}/${answeredCount} correct (${sessionAcc}%) on ${topic}. Keep going.`
      : `Tough session — ${correctCount}/${answeredCount} correct (${sessionAcc}%) on ${topic}. Consider revising before practicing more.`;

  const nextDifficulty = computeAdaptiveDifficulty(history, topic);
  const nextTopic = computeNextBestTopic(history, loadAnalyticsReport());

  return {
    message,
    sessionAccuracy: sessionAcc,
    answeredCount,
    correctCount,
    nextDifficultyAdvice: nextDifficulty,
    nextTopicAdvice: nextTopic,
  };
}

// ---------- 5. INTELLIGENCE SUMMARY ----------

/**
 * Master function: returns full intelligence snapshot for the Practice page.
 *
 * Returns:
 * {
 *   hasEnoughHistory: boolean,
 *   nextBestTopic: { topic, reason, source } | null,
 *   adaptiveDifficulty: { level, reason },
 *   mistakePatterns: Pattern[],
 *   totalAttempts: number,
 *   overallAccuracy: number | null,
 * }
 */
export function computePracticeIntelligence(selectedTopic) {
  const history = loadPracticeHistory();
  const analyticsReport = loadAnalyticsReport();

  const totalAttempts = history.length;
  const hasEnoughHistory = totalAttempts >= MIN_ATTEMPTS_FOR_INSIGHT;

  let overallAccuracy = null;
  if (totalAttempts > 0) {
    const correct = history.filter(a => a.isCorrect).length;
    overallAccuracy = Math.round((correct / totalAttempts) * 100);
  }

  const nextBestTopic = hasEnoughHistory
    ? computeNextBestTopic(history, analyticsReport)
    : null;

  const adaptiveDifficulty = computeAdaptiveDifficulty(history, selectedTopic);

  const mistakePatterns = hasEnoughHistory ? detectMistakePatterns(history) : [];

  return {
    hasEnoughHistory,
    nextBestTopic,
    adaptiveDifficulty,
    mistakePatterns,
    totalAttempts,
    overallAccuracy,
    history,
    analyticsReport,
  };
}
