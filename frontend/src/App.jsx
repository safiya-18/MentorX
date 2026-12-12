import { Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import Dashboard from './pages/Dashboard';
import Planner from './pages/Planner';
import Analytics from './pages/Analytics';
import Notes from './pages/Notes';
import Settings from './pages/Settings';
import Mentor from './pages/Mentor';
import Practice from './pages/Practice';
import Strategy from './pages/Strategy';
import Revision from './pages/Revision';
import Login from './pages/Login';
import Signup from './pages/Signup';
import { useTheme } from './hooks/useTheme';

function App() {
  useTheme();

  return (
    <AuthProvider>
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <Layout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/planner" element={<Planner />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/notes" element={<Notes />} />
                  <Route path="/mentor" element={<Mentor />} />
                  <Route path="/practice" element={<Practice />} />
                  <Route path="/strategy" element={<Strategy />} />
                  <Route path="/revision" element={<Revision />} />
                  <Route path="/settings" element={<Settings />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </AuthProvider>
  );
}

export default App;
