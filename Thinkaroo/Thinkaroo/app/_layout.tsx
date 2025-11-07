// app/_layout.tsx
import { Stack } from 'expo-router';
import React from 'react';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="story-selection" options={{ title: 'Choose a Story' }} />
      <Stack.Screen name="story-player" options={{ title: 'Kiara and the Dragon' }} />
      <Stack.Screen name="challenge" options={{ headerShown: false }} />
    </Stack>
  );
}
