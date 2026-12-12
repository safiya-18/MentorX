import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import ProtectedRoute from '../components/layout/ProtectedRoute';
import Login from '../pages/Login';
import { requestAIChat } from '../services/aiClient';
import { auth } from '../config/firebase';
import { clearUserLocalStorage } from '../services/authService';
import { useFirestoreSingleton } from '../hooks/useFirestoreSingleton';
import * as authService from '../services/authService';
import * as firestoreService from '../services/firestoreService';

jest.mock('../services/firestoreService', () => ({
  subscribeToDocument: jest.fn(() => jest.fn()),
  setUserDataDocument: jest.fn().mockResolvedValue(undefined),
  subscribeToCollection: jest.fn(() => jest.fn()),
  addCollectionItem: jest.fn(),
  updateCollectionItem: jest.fn(),
  deleteCollectionItem: jest.fn(),
  getUserDataDocument: jest.fn(),
}));

function SyncProbe({ storageKey, docName, initialValue }) {
  const [val] = useFirestoreSingleton(storageKey, docName, initialValue);
  return <div data-testid="sync-val">{JSON.stringify(val)}</div>;
}

describe('Phase 6 Firebase Auth, aiClient, and Firestore sync', () => {
  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('ProtectedRoute redirects unauthenticated users to /login and renders children when signed in', () => {
    const { rerender } = render(
      <AuthContext.Provider value={{ currentUser: null, loading: false }}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <div>Secret Dashboard</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();

    rerender(
      <AuthContext.Provider value={{ currentUser: { uid: 'u1' }, loading: false }}>
        <MemoryRouter key="authenticated" initialEntries={['/']}>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <div>Secret Dashboard</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Secret Dashboard')).toBeInTheDocument();
  });

  test('Login page submits email/password via authService', async () => {
    const user = userEvent.setup();
    const loginSpy = jest.spyOn(authService, 'loginUser').mockResolvedValue({
      user: { uid: 'u1' },
      error: null,
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText('Email'), 'student@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(loginSpy).toHaveBeenCalledWith('student@example.com', 'secret123');
    expect(await screen.findByText('Home')).toBeInTheDocument();
  });

  test('requestAIChat attaches Firebase ID token and preserves backend 401/502 errors', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ reply: 'Authenticated reply' }),
    });

    const reply = await requestAIChat({ message: 'Test prompt' });
    expect(reply).toBe('Authenticated reply');
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer mock-firebase-id-token',
        }),
      })
    );

    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Invalid or expired authentication token.' }),
    });

    await expect(requestAIChat({ message: 'Test prompt' })).rejects.toThrow(
      'Invalid or expired authentication token.'
    );
  });

  test('requestAIChat rejects when currentUser, getIdToken, or token is missing or fails', async () => {
    const originalUser = auth.currentUser;
    try {
      // Missing currentUser
      auth.currentUser = null;
      await expect(requestAIChat({ message: 'Test' })).rejects.toThrow(
        'Authentication required. Please sign in again.'
      );

      // Missing getIdToken
      auth.currentUser = { uid: 'u1' };
      await expect(requestAIChat({ message: 'Test' })).rejects.toThrow(
        'Authentication required. Please sign in again.'
      );

      // Token retrieval failure (expired/revoked session)
      auth.currentUser = {
        uid: 'u1',
        getIdToken: jest.fn().mockRejectedValue(new Error('auth/user-token-expired')),
      };
      await expect(requestAIChat({ message: 'Test' })).rejects.toThrow(
        'Your session has expired. Please sign in again.'
      );

      // Empty token
      auth.currentUser = {
        uid: 'u1',
        getIdToken: jest.fn().mockResolvedValue(''),
      };
      await expect(requestAIChat({ message: 'Test' })).rejects.toThrow(
        'Authentication required. Please sign in again.'
      );

      expect(global.fetch).not.toHaveBeenCalled();
    } finally {
      auth.currentUser = originalUser;
    }
  });

  test('clearUserLocalStorage clears user data keys while preserving mentorx-theme', () => {
    localStorage.setItem('mentorx-theme', 'dark');
    localStorage.setItem('practiceHistory', JSON.stringify([{ topic: 'OS' }]));
    localStorage.setItem('dashboardTasks', JSON.stringify([{ id: 1 }]));

    clearUserLocalStorage();

    expect(localStorage.getItem('mentorx-theme')).toBe('dark');
    expect(localStorage.getItem('practiceHistory')).toBeNull();
    expect(localStorage.getItem('dashboardTasks')).toBeNull();
  });

  test('useFirestoreSingleton migrates existing localStorage array without overwriting it when remote doc is null', async () => {
    const existing = [{ id: 1, topic: 'DBMS', isCorrect: true }];
    localStorage.setItem('practiceHistory', JSON.stringify(existing));

    firestoreService.subscribeToDocument.mockImplementation((_uid, _doc, cb) => {
      cb(null);
      return jest.fn();
    });

    render(
      <AuthContext.Provider value={{ currentUser: { uid: 'u-mig' }, loading: false }}>
        <SyncProbe storageKey="practiceHistory" docName="practiceHistory" initialValue={[]} />
      </AuthContext.Provider>
    );

    expect(screen.getByTestId('sync-val')).toHaveTextContent('DBMS');
    await waitFor(() => {
      expect(firestoreService.setUserDataDocument).toHaveBeenCalledWith(
        'u-mig',
        'practiceHistory',
        { items: existing }
      );
    });
  });
});
