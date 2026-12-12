/**
 * Phase 5.15 — Smart Practice Intelligence Panel
 *
 * Reads computed intelligence from practiceIntelligence.js utils and renders it.
 * Does NOT make AI calls — all logic is computed from real localStorage data.
 * Receives intelligence snapshot as props from Practice.jsx.
 */

import { motion } from 'framer-motion';
import { FiTarget, FiTrendingUp, FiAlertTriangle, FiInfo, FiCheckCircle } from 'react-icons/fi';

// ---- Sub-components ----

const SectionHeading = ({ icon: Icon, label, color = 'text-slate-700 dark:text-slate-200' }) => (
  <h3 className={`text-xs font-extrabold uppercase tracking-widest mb-3 flex items-center gap-2 ${color}`}>
    <Icon size={14} />
    {label}
  </h3>
);

const DifficultyBadge = ({ level }) => {
  const styles = {
    Easy:   'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700/40',
    Medium: 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-700/40',
    Hard:   'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-700/40',
  };
  return (
    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${styles[level] || styles.Medium}`}>
      {level}
    </span>
  );
};

const SeverityDot = ({ severity }) => {
  const color = severity === 'high'
    ? 'bg-red-500'
    : 'bg-orange-400';
  return <span className={`inline-block w-2 h-2 rounded-full shrink-0 mt-1.5 ${color}`} />;
};

// ---- Main component ----

const SmartPracticePanel = ({
  intelligence,
  selectedTopic,
  onSelectTopic,
}) => {
  const {
    hasEnoughHistory,
    nextBestTopic,
    adaptiveDifficulty,
    mistakePatterns,
    totalAttempts,
    overallAccuracy,
  } = intelligence;

  // Not enough data state
  if (!hasEnoughHistory) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 p-5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl"
      >
        <div className="flex items-start gap-3">
          <FiInfo size={18} className="text-slate-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Smart Practice Intelligence</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {totalAttempts === 0
                ? 'No practice history yet. Answer a few questions and MentorX will start adapting your recommendations.'
                : `Only ${totalAttempts} attempt${totalAttempts === 1 ? '' : 's'} recorded. Complete at least 3 practice questions to unlock adaptive insights.`}
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  // Full intelligence panel
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6 space-y-4"
    >
      {/* Section label */}
      <div className="flex items-center gap-2">
        <FiTrendingUp size={16} className="text-mentorBlue-500" />
        <h2 className="text-sm font-extrabold text-slate-700 dark:text-slate-200 uppercase tracking-widest">
          Smart Practice Intelligence
        </h2>
        <span className="ml-auto text-xs text-slate-400 dark:text-slate-500 font-medium">
          Based on {totalAttempts} attempt{totalAttempts === 1 ? '' : 's'}
        </span>
      </div>
      {/* Row 1: Overall Stats + Adaptive Difficulty */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Overall performance pill */}
        <div className="p-4 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl">
          <SectionHeading icon={FiTrendingUp} label="Your Overall Practice" />
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-50">
              {overallAccuracy !== null ? `${overallAccuracy}%` : '—'}
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              accuracy · {totalAttempts} attempts
            </span>
          </div>
          {overallAccuracy !== null && (
            <div className="mt-2 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  overallAccuracy > 65 ? 'bg-green-500' :
                  overallAccuracy > 40 ? 'bg-orange-400' : 'bg-red-500'
                }`}
                style={{ width: `${overallAccuracy}%` }}
              />
            </div>
          )}
        </div>

        {/* Adaptive difficulty */}
        <div className="p-4 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl">
          <SectionHeading icon={FiTarget} label="Adaptive Difficulty" />
          <div className="flex items-center gap-2 mb-2">
            <DifficultyBadge level={adaptiveDifficulty.level} />
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Recommended</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {adaptiveDifficulty.reason}
          </p>
        </div>
      </div>

      {/* Row 2: Next Best Topic */}
      {nextBestTopic && (
        <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700/40 rounded-xl">
          <SectionHeading icon={FiTarget} label="Next Best Topic to Practice" color="text-indigo-700 dark:text-indigo-300" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold text-slate-900 dark:text-slate-100">{nextBestTopic.topic}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{nextBestTopic.reason}</p>
            </div>
            <button
              onClick={() => onSelectTopic(nextBestTopic.topic)}
              className={`shrink-0 px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
                selectedTopic === nextBestTopic.topic
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-800 border border-indigo-300 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/40'
              }`}
            >
              {selectedTopic === nextBestTopic.topic ? (
                <span className="flex items-center gap-1"><FiCheckCircle size={14} /> Selected</span>
              ) : 'Practice This'}
            </button>
          </div>
        </div>
      )}

      {/* Row 3: Mistake Patterns */}
      {mistakePatterns.length > 0 && (
        <div className="p-4 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-700/40 rounded-xl">
          <SectionHeading icon={FiAlertTriangle} label="Detected Patterns" color="text-amber-700 dark:text-amber-300" />
          <div className="space-y-3">
            {mistakePatterns.map((p, i) => (
              <div key={i} className="flex gap-2.5">
                <SeverityDot severity={p.severity} />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{p.topic}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{p.pattern}</p>
                  <p className="text-xs text-amber-700 dark:text-amber-400 font-semibold mt-0.5">→ {p.suggestion}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default SmartPracticePanel;
