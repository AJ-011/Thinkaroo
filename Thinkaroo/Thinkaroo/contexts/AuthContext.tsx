import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../config/supabase';

interface ChildProfile {
  id: string;
  name: string;
  age: number;
  parent_id: string;
}

interface AuthContextType {
  user: any;
  childProfile: ChildProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setActiveChild: (childProfile: ChildProfile | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [childProfile, setChildProfile] = useState<ChildProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    console.log('📧 SignIn called with email:', email);
    console.log('🔐 Calling Supabase auth.signInWithPassword...');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    console.log('📬 Supabase response received');
    console.log('Data:', data);
    console.log('Error:', error);

    if (error) {
      console.error('❌ Supabase auth error:', error);
      throw error;
    }

    console.log('✅ Setting user state');
    setUser(data.user);
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setChildProfile(null);
  };

  const setActiveChild = (profile: ChildProfile | null) => {
    setChildProfile(profile);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        childProfile,
        loading,
        signIn,
        signOut,
        setActiveChild,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Temporary demo mode for testing without full auth UI
export function useDemoAuth() {
  const [childProfile] = useState<ChildProfile>({
    id: 'd5748a55-2722-44d7-98c0-da22c7cdcd20',
    name: 'Demo Child',
    age: 7,
    parent_id: 'demo-parent-id',
  });

  return {
    childProfile,
    loading: false,
  };
}
