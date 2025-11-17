// app/_layout.tsx
import { Stack } from 'expo-router';
import React from 'react';
import { AuthProvider } from '../contexts/AuthContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Log In' }} />
        <Stack.Screen name="signup" options={{ title: 'Sign Up' }} />
        <Stack.Screen name="child-selection" options={{ title: 'Select Child', headerBackVisible: false }} />
        <Stack.Screen name="story-selection" options={{ title: 'Choose a Story' }} />
        <Stack.Screen name="story-player" options={{ title: 'Kiara and the Dragon' }} />
        <Stack.Screen name="challenge" options={{ headerShown: false }} />
      </Stack>
    </AuthProvider>
  );
}
