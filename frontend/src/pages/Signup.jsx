import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { signupUser, loginWithGoogle } from '../services/authService';
import toast from 'react-hot-toast';

const Signup = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signupUser(email, password);
    setLoading(false);
    if (error) {
      toast.error(error);
    } else {
      toast.success('Account created successfully!');
      navigate('/');
    }
  };

  const handleGoogleLogin = async () => {
    const { error } = await loginWithGoogle();
    if (error) {
      toast.error(error);
    } else {
      toast.success('Signed up with Google!');
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 relative flex items-center justify-center p-4">
      <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-mentorBlue-50/80 dark:from-mentorBlue-900/20 to-transparent -z-10" />
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full bg-mentorBlue-200/20 dark:bg-mentorBlue-900/15 blur-[100px] -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-8 w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-lg bg-gradient-to-tr from-mentorBlue-600 to-mentorBlue-500 flex items-center justify-center text-white font-bold text-2xl mx-auto mb-4">
            M
          </div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Create an Account</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Join MentorX to supercharge your preparation</p>
        </div>

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label htmlFor="signup-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-mentorBlue-400 focus:ring-1 focus:ring-mentorBlue-400"
              required
            />
          </div>
          <div>
            <label htmlFor="signup-password" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-mentorBlue-400 focus:ring-1 focus:ring-mentorBlue-400"
              required
              minLength={6}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-mentorBlue-600 hover:bg-mentorBlue-700 text-white rounded-xl font-medium transition-colors disabled:opacity-70 shadow-md hover:shadow-lg"
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center">
          <div className="h-px bg-slate-200 dark:bg-slate-700 w-full" />
          <span className="px-4 text-sm text-slate-400 bg-white/50 dark:bg-slate-800/60 rounded-full">OR</span>
          <div className="h-px bg-slate-200 dark:bg-slate-700 w-full" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          className="mt-6 w-full py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-sm"
        >
          <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-5 h-5" />
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-mentorBlue-600 dark:text-mentorBlue-400 font-medium hover:underline">
            Log In
          </Link>
        </p>
      </motion.div>
    </div>
  );
};

export default Signup;
