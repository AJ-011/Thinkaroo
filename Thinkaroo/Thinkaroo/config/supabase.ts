import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

const supabaseUrl = Constants.expoConfig?.extra?.supabaseUrl || process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = Constants.expoConfig?.extra?.supabaseAnonKey || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

console.log('🔍 Supabase Config Check:');
console.log('URL from Constants:', Constants.expoConfig?.extra?.supabaseUrl);
console.log('URL from env:', process.env.EXPO_PUBLIC_SUPABASE_URL);
console.log('Final URL:', supabaseUrl);
console.log('Key exists:', !!supabaseAnonKey);

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('⚠️ Supabase URL or Anon Key is missing. Please check your .env file.');
}

// Client-side Supabase client with anonymous key
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Persist auth state in AsyncStorage
    storage: undefined, // Will use default AsyncStorage in React Native
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
