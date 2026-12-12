import { useState } from 'react';
import { motion } from 'framer-motion';
import { FiTarget, FiCheck } from 'react-icons/fi';
import Confetti from 'react-confetti';
import { useFirestoreSingleton } from '../../hooks/useFirestoreSingleton';
import toast from 'react-hot-toast';

const DailyGoalCard = () => {
  const [goal, setGoal] = useFirestoreSingleton('dailyGoal', 'dailyGoal', { text: '', completed: false, date: new Date().toDateString() });
  const todayStr = new Date().toDateString();
  const isTodayGoal = goal.date === todayStr;
  const activeGoal = isTodayGoal ? goal : { text: '', completed: false, date: todayStr };

  const [inputValue, setInputValue] = useState(activeGoal.text);
  const [showConfetti, setShowConfetti] = useState(false);

  const handleSetGoal = () => {
    if (inputValue.trim()) {
      setGoal({ text: inputValue.trim(), completed: false, date: new Date().toDateString() });
      toast.success("Daily goal set!");
    }
  };

  const handleComplete = () => {
    setGoal({ ...activeGoal, completed: true, date: new Date().toDateString() });
    setShowConfetti(true);
    toast.success("Goal completed! Amazing work!");
    setTimeout(() => setShowConfetti(false), 5000);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-card p-6 relative overflow-hidden h-full flex flex-col"
    >
      {showConfetti && <div className="absolute inset-0 pointer-events-none z-50"><Confetti width={400} height={300} recycle={false} /></div>}
      
      <div className="flex items-center gap-2 mb-4">
        <FiTarget className="text-mentorBlue-500" size={24} />
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Today's Goal</h2>
      </div>

      {!activeGoal.text ? (
        <div className="flex flex-col gap-3 mt-4">
          <input 
            type="text" 
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="What's your main focus today?"
            className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-mentorBlue-400 focus:ring-1 focus:ring-mentorBlue-400 bg-white/50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
          />
          <button 
            onClick={handleSetGoal}
            className="w-full py-2 bg-mentorBlue-600 hover:bg-mentorBlue-700 text-white rounded-xl font-medium transition-colors"
          >
            Set Goal
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center flex-grow text-center gap-4">
          <p className={`text-lg font-medium ${activeGoal.completed ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-700 dark:text-slate-200'}`}>
            {activeGoal.text}
          </p>
          {!activeGoal.completed ? (
            <button 
              onClick={handleComplete}
              className="px-6 py-2 bg-green-500 hover:bg-green-600 text-white rounded-full font-medium flex items-center gap-2 transition-transform hover:scale-105 shadow-md"
            >
              <FiCheck /> Complete Goal
            </button>
          ) : (
            <div className="text-green-500 font-semibold flex items-center gap-2">
              <FiCheck size={24} /> Completed!
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default DailyGoalCard;
