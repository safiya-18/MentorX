import { motion } from 'framer-motion';

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

const getProfileName = () => {
  try {
    const raw = localStorage.getItem('mentorxProfile');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.name && typeof parsed.name === 'string' && parsed.name.trim()) {
        return parsed.name.trim();
      }
    }
  } catch {
    // ignore invalid profile JSON
  }
  return 'Aspirant';
};

const HeroSection = () => {
  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const greeting = getTimeGreeting();
  const userName = getProfileName();

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="glass-card p-8 flex flex-col md:flex-row justify-between items-start md:items-center bg-gradient-to-br from-white/90 to-mentorBlue-50/50 dark:from-slate-800/90 dark:to-slate-900/90"
    >
      <div>
        <p className="text-mentorBlue-600 dark:text-mentorBlue-400 font-medium text-sm mb-1">{currentDate}</p>
        <h1 className="text-3xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 tracking-tight mb-2">
          {greeting}, {userName} <span className="inline-block origin-[70%_70%] animate-[wave_2s_ease-in-out_infinite]">👋</span>
        </h1>
        <p className="text-slate-500 dark:text-slate-400 max-w-lg">
          "The future depends on what you do today." — Mahatma Gandhi
        </p>
      </div>
      
      <div className="mt-6 md:mt-0 hidden md:block">
        <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center gap-4">
          <div className="w-12 h-12 bg-mentorBlue-100 dark:bg-mentorBlue-900/50 rounded-full flex items-center justify-center text-mentorBlue-600 dark:text-mentorBlue-400 font-bold text-xl">
            🔥
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Current Streak</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">14 Days</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default HeroSection;
