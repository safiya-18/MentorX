/**
 * Practice.jsx — Phase 5.15 Smart Practice Intelligence
 *
 * Preserves all existing Phase 5.13 functionality.
 * Adds:
 *   - SmartPracticePanel (next best topic, adaptive difficulty, mistake patterns)
 *   - PostSessionFeedback (per-question feedback after submit)
 *   - Adaptive difficulty injected into AI prompt
 *   - availableTopics enriched from intelligence next-best-topic
 */

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FiRefreshCw, FiCheckCircle, FiXCircle, FiBookOpen, FiAlertCircle, FiTarget } from 'react-icons/fi';
import ReactMarkdown from 'react-markdown';
import { useLocalStorage } from '../hooks/useLocalStorage';
import SmartPracticePanel from '../components/practice/SmartPracticePanel';
import PostSessionFeedback from '../components/practice/PostSessionFeedback';
import {
  computePracticeIntelligence,
  computePostSessionFeedback,
  loadPracticeHistory,
} from '../utils/practiceIntelligence';
import { parseApiError } from '../utils/parseApiError';

const Practice = () => {
  const [sessionState, setSessionState] = useLocalStorage('practiceSession', {
    score: 0,
    totalAttempted: 0,
  });
  // eslint-disable-next-line no-unused-vars
  const [practiceHistory, setPracticeHistory] = useLocalStorage('practiceHistory', []);

  const [availableTopics, setAvailableTopics] = useState(['General GATE Practice']);
  const [selectedTopic, setSelectedTopic] = useState('General GATE Practice');

  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Phase 5.13 – existing adaptive recommendations (from analytics)
  const [recommendedTopics, setRecommendedTopics] = useState([]);
  const [weakTopicContextMap, setWeakTopicContextMap] = useState({});

  // Phase 5.15 – Smart Practice Intelligence
  const [intelligence, setIntelligence] = useState(null);

  // Track questions answered in the current visual session (since last "Restart Session")
  const [sessionAnswered, setSessionAnswered] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);

  // Post-session feedback (shown after each submit)
  const [postFeedback, setPostFeedback] = useState(null);

  // ---- Load topics + intelligence on mount ----
  const refreshIntelligence = useCallback(() => {
    const intel = computePracticeIntelligence(selectedTopic);
    setIntelligence(intel);
    return intel;
  }, [selectedTopic]);

  useEffect(() => {
    let topicsSet = new Set(['General GATE Practice']);

    // Load topics from study sessions
    try {
      const sessionsStr = localStorage.getItem('studySessions');
      if (sessionsStr) {
        const sessions = JSON.parse(sessionsStr);
        sessions.forEach(s => {
          if (s.subject && s.topic) {
            topicsSet.add(`${s.subject} - ${s.topic}`);
          } else if (s.subject) {
            topicsSet.add(s.subject);
          }
        });
      }
    } catch (e) {
      console.warn('Could not parse study sessions for topics', e);
    }

    // Load AI Analytics – existing Phase 5.13 logic
    let recs = [];
    let weakMap = {};
    try {
      const analyticsStr = localStorage.getItem('aiAnalyticsReport');
      if (analyticsStr) {
        const analytics = JSON.parse(analyticsStr);
        if (analytics.topicPerformance && Array.isArray(analytics.topicPerformance)) {
          let weakTopics = analytics.topicPerformance.filter(t => t.status === 'Weak');
          const parseAcc = (str) => parseInt(str.replace(/[^0-9]/g, '')) || 0;
          weakTopics.sort((a, b) => parseAcc(a.accuracy) - parseAcc(b.accuracy));
          recs = weakTopics.slice(0, 3);
          recs.forEach(t => {
            weakMap[t.topic] = t;
            topicsSet.add(t.topic);
          });
        }
      }
    } catch (e) {
      console.warn('Could not parse aiAnalyticsReport', e);
    }

    // Phase 5.15: also add the intelligence-computed next best topic to the selector
    const intel = computePracticeIntelligence('General GATE Practice');

    if (intel.nextBestTopic) {
      topicsSet.add(intel.nextBestTopic.topic);
    }

    setTimeout(() => {
      setAvailableTopics(Array.from(topicsSet));
      setRecommendedTopics(recs);
      setWeakTopicContextMap(weakMap);
      setIntelligence(intel);
    }, 0);
  }, []);

  // Recompute intelligence when selectedTopic changes
  useEffect(() => {
    const timer = setTimeout(() => {
      refreshIntelligence();
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedTopic, refreshIntelligence]);

  // ---- Generate question ----
  const generateQuestion = async () => {
    setIsLoading(true);
    setError(null);
    setCurrentQuestion(null);
    setSelectedOption(null);
    setIsSubmitted(false);
    setPostFeedback(null);

    try {
      let promptTopicContext = selectedTopic === 'General GATE Practice'
        ? 'General GATE exam topics'
        : `the specific topic: ${selectedTopic}`;

      // Existing Phase 5.13: weak topic context from analytics
      const weakContext = weakTopicContextMap[selectedTopic];
      if (weakContext) {
        promptTopicContext += `\n\nThe student has demonstrated weakness in this topic based on previous practice:
Topic: ${weakContext.topic}
Accuracy: ${weakContext.accuracy}
Attempts: ${weakContext.attempts}
Advice: ${weakContext.advice}

Generate a targeted practice question that tests the student's understanding of this weak area. Prefer conceptual/application questions. Do not make it unnecessarily trivial.`;
      }

      // Phase 5.15: inject adaptive difficulty into AI prompt
      const currentIntel = intelligence || computePracticeIntelligence(selectedTopic);
      const difficultyLevel = currentIntel.adaptiveDifficulty?.level || 'Medium';
      const difficultyInstruction = {
        Easy:   'Make the question straightforward and foundational — test basic understanding.',
        Medium: 'Make the question moderately challenging — test understanding and application.',
        Hard:   'Make the question challenging and application-focused — test deep understanding.',
      }[difficultyLevel] || 'Make the question moderately challenging.';

      const promptText = `You are MentorX, an AI study mentor for a GATE aspirant.
Generate ONE highly relevant multiple-choice practice question for ${promptTopicContext}.
Do NOT claim it is an official GATE question, this is for AI-generated practice.

Difficulty: ${difficultyLevel}. ${difficultyInstruction}

You MUST return ONLY valid JSON in the exact structure below, with no markdown formatting or extra text outside the JSON.
{
  "question": "Question text here. You can use markdown for math or code.",
  "options": [
    "Option A",
    "Option B",
    "Option C",
    "Option D"
  ],
  "correctIndex": 0,
  "explanation": "Short, concise explanation of why this is correct."
}

Rules:
- Exactly 4 options.
- correctIndex must be an integer between 0 and 3.
- Do NOT wrap in \`\`\`json blocks, just return the raw JSON object.`;

      const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
      const response = await fetch(`${apiUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: promptText, responseFormat: 'json' })
      });

      if (!response.ok) {
        throw new Error(await parseApiError(response, 'API Response not ok'));
      }

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      // Clean response if it contains markdown JSON fences
      let rawJson = data.reply.trim();
      if (rawJson.startsWith('```json')) {
        rawJson = rawJson.replace(/^```json/, '').replace(/```$/, '').trim();
      } else if (rawJson.startsWith('```')) {
        rawJson = rawJson.replace(/^```/, '').replace(/```$/, '').trim();
      }

      let parsed;
      try {
        parsed = JSON.parse(rawJson);
      } catch (parseError) {
        console.error('AI returned malformed JSON:', rawJson);
        throw new Error('The AI generated a malformed question. Please try again.', { cause: parseError });
      }

      // Validate structure
      if (
        !parsed.question ||
        typeof parsed.question !== 'string' ||
        !Array.isArray(parsed.options) ||
        parsed.options.length !== 4 ||
        typeof parsed.correctIndex !== 'number' ||
        parsed.correctIndex < 0 ||
        parsed.correctIndex > 3 ||
        !parsed.explanation
      ) {
        throw new Error('The AI response was missing required fields. Please try again.');
      }

      setCurrentQuestion(parsed);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Practice question generation is temporarily unavailable. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectOption = (index) => {
    if (isSubmitted) return;
    setSelectedOption(index);
  };

  const handleSubmit = () => {
    if (selectedOption === null || isSubmitted) return;
    setIsSubmitted(true);

    const isCorrect = selectedOption === currentQuestion.correctIndex;

    setSessionState(prev => ({
      ...prev,
      totalAttempted: prev.totalAttempted + 1,
      score: isCorrect ? prev.score + 1 : prev.score
    }));

    const newAnswered = sessionAnswered + 1;
    const newCorrect = sessionCorrect + (isCorrect ? 1 : 0);
    setSessionAnswered(newAnswered);
    setSessionCorrect(newCorrect);

    const newAttempt = {
      id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
      topic: selectedTopic,
      question: currentQuestion.question,
      userAnswer: currentQuestion.options[selectedOption],
      correctAnswer: currentQuestion.options[currentQuestion.correctIndex],
      isCorrect,
      timestamp: new Date().toISOString()
    };

    // Write to history first, then compute feedback from fresh history
    setPracticeHistory(prev => {
      const updated = [...(prev || []), newAttempt];
      if (updated.length > 200) {
        return updated.slice(updated.length - 200);
      }
      return updated;
    });

    // Compute post-session feedback using the freshly updated history
    // We read directly so we have the latest attempt included
    const freshHistory = [...loadPracticeHistory(), newAttempt];
    const feedback = computePostSessionFeedback(
      { topic: selectedTopic, answeredCount: newAnswered, correctCount: newCorrect },
      freshHistory
    );
    setPostFeedback(feedback);

    // Refresh intelligence panel
    setIntelligence(computePracticeIntelligence(selectedTopic));
  };

  const handleRestart = () => {
    setSessionState({ score: 0, totalAttempted: 0 });
    setCurrentQuestion(null);
    setSelectedOption(null);
    setIsSubmitted(false);
    setError(null);
    setPostFeedback(null);
    setSessionAnswered(0);
    setSessionCorrect(0);
    setIntelligence(computePracticeIntelligence(selectedTopic));
  };

  // Handle "Practice This" from SmartPracticePanel or PostSessionFeedback
  const handleSelectTopicFromIntelligence = (topic) => {
    if (!availableTopics.includes(topic)) {
      setAvailableTopics(prev => [...prev, topic]);
    }
    setSelectedTopic(topic);
    setCurrentQuestion(null);
    setSelectedOption(null);
    setIsSubmitted(false);
    setPostFeedback(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span>🤖</span> AI-Generated Practice
          </h1>
          <p className="text-slate-600 dark:text-slate-300 mt-1">
            Test your knowledge with dynamic, AI-generated questions.
          </p>
        </div>
        <div className="glass-card px-4 py-3 flex items-center gap-4 border border-slate-200 dark:border-slate-700">
          <div className="text-sm">
            <span className="text-slate-600 dark:text-slate-300 font-medium">Session Score:</span>
            <span className="font-bold text-mentorBlue-700 dark:text-mentorBlue-400 ml-2 text-lg">
              {sessionState.score} / {sessionState.totalAttempted}
            </span>
          </div>
          <button
            onClick={handleRestart}
            className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            title="Restart Session"
          >
            <FiRefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* Phase 5.15: Smart Practice Intelligence Panel */}
      {intelligence && (
        <SmartPracticePanel
          intelligence={intelligence}
          selectedTopic={selectedTopic}
          onSelectTopic={handleSelectTopicFromIntelligence}
        />
      )}

      <div className="glass-card p-6">
        {/* Phase 5.13: Adaptive Practice section (existing — kept intact) */}
        {(!currentQuestion && !isLoading) && (
          <div className="mb-8 p-5 bg-indigo-50/50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50 rounded-xl">
            <div className="flex items-center gap-2 mb-4">
              <FiTarget className="text-indigo-600 dark:text-indigo-400" size={20} />
              <h3 className="font-bold text-lg text-indigo-900 dark:text-indigo-300">Adaptive Practice</h3>
              {recommendedTopics.length > 0 && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full ml-auto">
                  {recommendedTopics.length} weak {recommendedTopics.length === 1 ? 'topic' : 'topics'} detected
                </span>
              )}
            </div>

            {recommendedTopics.length > 0 ? (
              <>
                <p className="text-sm text-indigo-800/80 dark:text-indigo-200/80 mb-4 font-medium">
                  Based on your recent practice performance, you should focus on:
                </p>
                <div className="flex flex-col gap-3">
                  {recommendedTopics.map((t, i) => (
                    <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-800/80 p-3 rounded-lg border border-indigo-100 dark:border-indigo-800/30 shadow-sm">
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-slate-100">{t.topic}</h4>
                        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mt-1">
                          {t.accuracy} accuracy • {t.attempts} attempts
                        </p>
                      </div>
                      <button
                        onClick={() => setSelectedTopic(t.topic)}
                        className={`px-4 py-2 rounded-md text-sm font-bold transition-colors shrink-0 ${
                          selectedTopic === t.topic
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-900/50 dark:hover:bg-indigo-800 text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {selectedTopic === t.topic ? 'Selected' : 'Practice Weak Topic'}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-indigo-800/70 dark:text-indigo-300/70 font-medium italic">
                Keep practicing to unlock adaptive recommendations.
              </p>
            )}
          </div>
        )}

        {/* Topic selector + Generate button */}
        <div className="mb-6 flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-grow w-full">
            <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
              Select Topic
            </label>
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              disabled={isLoading || (currentQuestion && !isSubmitted)}
              className="w-full bg-white dark:bg-slate-800/80 border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 text-slate-800 dark:text-slate-100 font-medium focus:ring-2 focus:ring-mentorBlue-500 outline-none transition-all disabled:opacity-50"
            >
              {availableTopics.map(topic => (
                <option key={topic} value={topic}>{topic}</option>
              ))}
            </select>
          </div>
          <button
            onClick={generateQuestion}
            disabled={isLoading || (currentQuestion && !isSubmitted)}
            className="w-full md:w-auto px-6 py-2.5 bg-mentorBlue-600 hover:bg-mentorBlue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <FiRefreshCw className="animate-spin" />
            ) : (
              <FiBookOpen />
            )}
            {currentQuestion ? 'Generate Another' : 'Generate Question'}
          </button>
        </div>

        {/* Error */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-lg flex items-center gap-3 text-red-600 dark:text-red-400"
          >
            <FiAlertCircle size={20} className="shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </motion.div>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="py-12 flex flex-col items-center justify-center text-slate-600 dark:text-slate-300">
            <div className="flex gap-2 mb-4">
              <div className="w-3 h-3 rounded-full bg-mentorBlue-600 dark:bg-mentorBlue-400 animate-bounce" />
              <div className="w-3 h-3 rounded-full bg-mentorBlue-600 dark:bg-mentorBlue-400 animate-bounce" style={{ animationDelay: '0.2s' }} />
              <div className="w-3 h-3 rounded-full bg-mentorBlue-600 dark:bg-mentorBlue-400 animate-bounce" style={{ animationDelay: '0.4s' }} />
            </div>
            <p className="font-semibold">Crafting a relevant question...</p>
          </div>
        )}

        {/* Question card */}
        {currentQuestion && !isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6"
          >
            <div className="prose prose-slate dark:prose-invert max-w-none bg-slate-50 dark:bg-slate-800/60 p-6 rounded-xl border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-50 [&>p]:text-slate-900 dark:[&>p]:text-slate-50">
              <ReactMarkdown>{currentQuestion.question}</ReactMarkdown>
            </div>

            <div className="space-y-3">
              {currentQuestion.options.map((option, index) => {
                const isSelected = selectedOption === index;
                const isCorrectIndex = index === currentQuestion.correctIndex;

                let optionClasses = 'w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 ';

                if (!isSubmitted) {
                  if (isSelected) {
                    optionClasses += 'border-mentorBlue-500 bg-mentorBlue-50 dark:bg-mentorBlue-900/30 text-mentorBlue-800 dark:text-mentorBlue-100 font-semibold';
                  } else {
                    optionClasses += 'border-slate-300 dark:border-slate-600 hover:border-mentorBlue-400 dark:hover:border-mentorBlue-600 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60';
                  }
                } else {
                  if (isCorrectIndex) {
                    optionClasses += 'border-green-600 bg-green-50 dark:bg-green-900/40 text-green-800 dark:text-green-100 font-bold shadow-sm';
                  } else if (isSelected && !isCorrectIndex) {
                    optionClasses += 'border-rose-500 bg-rose-50 dark:bg-rose-900/30 text-rose-800 dark:text-rose-100 font-semibold';
                  } else {
                    optionClasses += 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 opacity-75';
                  }
                }

                return (
                  <button
                    key={index}
                    onClick={() => handleSelectOption(index)}
                    disabled={isSubmitted}
                    className={optionClasses}
                  >
                    <div className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center mt-0.5 transition-colors ${
                      isSubmitted
                        ? (isCorrectIndex ? 'border-green-600 text-green-600 dark:border-green-400 dark:text-green-400' : (isSelected ? 'border-rose-500 text-rose-500 dark:border-rose-400 dark:text-rose-400' : 'border-slate-300 dark:border-slate-600'))
                        : (isSelected ? 'border-mentorBlue-500 bg-mentorBlue-500' : 'border-slate-400 dark:border-slate-500')
                    }`}>
                      {isSubmitted && isCorrectIndex && <FiCheckCircle size={16} />}
                      {isSubmitted && isSelected && !isCorrectIndex && <FiXCircle size={16} />}
                      {!isSubmitted && isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                    <div className="font-medium text-[15px]">
                      {option}
                    </div>
                  </button>
                );
              })}
            </div>

            {!isSubmitted ? (
              <button
                onClick={handleSubmit}
                disabled={selectedOption === null}
                className="w-full py-3.5 bg-slate-800 dark:bg-slate-200 hover:bg-slate-900 dark:hover:bg-white text-white dark:text-slate-900 rounded-xl font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Submit Answer
              </button>
            ) : (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-8 space-y-5 overflow-hidden"
              >
                {/* Correct/Incorrect result */}
                <div className={`p-6 rounded-xl border-2 ${selectedOption === currentQuestion.correctIndex ? 'bg-green-50 border-green-200 dark:bg-green-900/40 dark:border-green-700/50' : 'bg-rose-50 border-rose-200 dark:bg-rose-950/50 dark:border-rose-800/50'}`}>
                  <h4 className={`text-lg font-bold flex items-center gap-2 mb-3 ${selectedOption === currentQuestion.correctIndex ? 'text-green-800 dark:text-green-300' : 'text-rose-800 dark:text-rose-300'}`}>
                    {selectedOption === currentQuestion.correctIndex ? (
                      <><FiCheckCircle size={20} /> Correct!</>
                    ) : (
                      <><FiXCircle size={20} /> Incorrect</>
                    )}
                  </h4>
                  <div className={`prose prose-sm max-w-none font-medium leading-relaxed ${selectedOption === currentQuestion.correctIndex ? 'text-green-900 dark:text-green-100 [&>p]:text-green-900 dark:[&>p]:text-green-100' : 'text-rose-900 dark:text-rose-100 [&>p]:text-rose-900 dark:[&>p]:text-rose-100'}`}>
                    <ReactMarkdown>{currentQuestion.explanation}</ReactMarkdown>
                  </div>
                </div>

                {/* Phase 5.15: Post-session feedback */}
                <PostSessionFeedback
                  feedback={postFeedback}
                  onSelectNextTopic={handleSelectTopicFromIntelligence}
                />

                <button
                  onClick={generateQuestion}
                  className="w-full py-3.5 bg-mentorBlue-600 hover:bg-mentorBlue-700 text-white rounded-xl font-bold transition-colors"
                >
                  Next Question
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default Practice;
