import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  signInWithPopup,
} from 'firebase/auth';
import { auth, googleProvider } from '../config/firebase';

const USER_STORAGE_KEYS = [
  'studySessions',
  'mentorxNotes',
  'mentorxProfile',
  'dailyGoal',
  'achievements',
  'pomodoroState',
  'dailyReflection',
  'motivationDate',
  'motivationQuoteIndex',
  'dashboardTasks',
  'practiceHistory',
  'practiceSession',
  'aiAnalyticsReport',
  'weeklyStrategy',
  'revisionNotes',
  'aiStudyPlan',
];

export const clearUserLocalStorage = () => {
  if (typeof window === 'undefined') return;
  USER_STORAGE_KEYS.forEach((key) => {
    window.localStorage.removeItem(key);
  });
};

export const signupUser = async (email, password) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    return { user: userCredential.user, error: null };
  } catch (error) {
    return { user: null, error: error.message };
  }
};

export const loginUser = async (email, password) => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return { user: userCredential.user, error: null };
  } catch (error) {
    return { user: null, error: error.message };
  }
};

export const loginWithGoogle = async () => {
  try {
    const userCredential = await signInWithPopup(auth, googleProvider);
    return { user: userCredential.user, error: null };
  } catch (error) {
    return { user: null, error: error.message };
  }
};

export const logoutUser = async () => {
  try {
    await signOut(auth);
    clearUserLocalStorage();
    return { error: null };
  } catch (error) {
    return { error: error.message };
  }
};
