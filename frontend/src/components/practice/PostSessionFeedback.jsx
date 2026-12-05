/**
 * Phase 5.15 — Post-Session Feedback Card
 *
 * Shown after the student submits an answer each session.
 * All data is from real practice history — no invented stats.
 */

import { motion } from 'framer-motion';
import { FiTrendingUp, FiArrowRight, FiTarget } from 'react-icons/fi';

const DifficultyBadge = ({ level }) => {
  const styles = {
    Easy:   'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    Medium: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
    Hard:   'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  };
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${styles[level] || styles.Medium}`}>
      {level}
    </span>
  );
};

const PostSessionFeedback = ({ feedback, onSelectNextTopic }) => {
  if (!feedback) return null;

  const {
    message,
    sessionAccuracy,
    answeredCount,
    correctCount,
    nextDifficultyAdvice,
    nextTopicAdvice,
  } = feedback;

  const isGood = sessionAccuracy >= 70;
  const colorClass = sessionAccuracy === 100
    ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-700/50'
    : isGood
    ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-700/50'
    : 'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-700/50';

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className={`mt-4 p-4 rounded-xl border ${colorClass} overflow-hidden`}
    >
      <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-2">
        <FiTrendingUp size={14} />
        Session Feedback
      </h4>

      <p className="text-sm text-slate-700 dark:text-slate-300 mb-3">{message}</p>

      <div className="flex flex-wrap gap-4 text-xs">
        <div>
          <span className="font-semibold text-slate-600 dark:text-slate-400">Questions answered:</span>{' '}
          <span className="font-bold text-slate-900 dark:text-slate-100">{answeredCount}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-600 dark:text-slate-400">Correct:</span>{' '}
          <span className="font-bold text-green-700 dark:text-green-400">{correctCount}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-600 dark:text-slate-400">Accuracy:</span>{' '}
          <span className="font-bold text-slate-900 dark:text-slate-100">{sessionAccuracy}%</span>
        </div>
      </div>

      {/* Next difficulty recommendation */}
      {nextDifficultyAdvice && (
        <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-700/50 flex items-center gap-2">
          <FiTarget size={12} className="text-slate-500 shrink-0" />
          <span className="text-xs text-slate-600 dark:text-slate-400">
            Recommended next difficulty:{' '}
          </span>
          <DifficultyBadge level={nextDifficultyAdvice.level} />
        </div>
      )}

      {/* Next topic suggestion */}
      {nextTopicAdvice && (
        <div className="mt-2 flex items-start gap-2">
          <FiArrowRight size={12} className="text-slate-500 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="text-slate-600 dark:text-slate-400">Suggested next topic: </span>
            <button
              onClick={() => onSelectNextTopic && onSelectNextTopic(nextTopicAdvice.topic)}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {nextTopicAdvice.topic}
            </button>
            <span className="text-slate-500 dark:text-slate-500 ml-1">— {nextTopicAdvice.reason}</span>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default PostSessionFeedback;
