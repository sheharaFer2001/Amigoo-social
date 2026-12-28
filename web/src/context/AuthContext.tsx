'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  refreshAccessToken,
  setAccessToken,
} from '../lib/api';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  bio?: string | null;
  avatarKey?: string | null;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch the currently logged-in user's profile
  const refreshUser = async () => {
    try {
      const profile = await apiFetch<UserProfile>('/auth/me');
      setUser(profile);
    } catch {
      setUser(null);
    }
  };

  // On initial page load, silently check if a valid refresh_token cookie exists
  useEffect(() => {
    async function restoreSession() {
      const token = await refreshAccessToken();
      if (token) {
        await refreshUser();
      }
      setLoading(false);
    }
    restoreSession();
  }, []);

  // Log in and store the returned access token + user state
  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ accessToken: string; user: UserProfile }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
    );
    setAccessToken(data.accessToken);
    await refreshUser();
  };

  // Register a new account and immediately log the user in
  const register = async (
    username: string,
    email: string,
    password: string,
  ) => {
    await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
    await login(email, password);
  };

  // Clear Redis session, cookie, and local React state
  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook for easy access in any component
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}