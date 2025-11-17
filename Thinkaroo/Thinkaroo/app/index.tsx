// app/index.tsx
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

export default function WelcomeScreen() {
  const { user, childProfile, loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    // If not logged in, redirect to login
    if (!user) {
      router.replace('/login');
      return;
    }

    // If logged in but no child selected, redirect to child selection
    if (!childProfile) {
      router.replace('/child-selection');
      return;
    }
  }, [user, childProfile, loading]);

  // Show loading while checking auth state
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ECA72C" />
      </View>
    );
  }

  // If we have both user and child profile, show welcome screen
  if (user && childProfile) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Hi {childProfile.name},</Text>
        <Text style={styles.subtitle}>are you ready for today's adventure?</Text>

        <Pressable
          style={styles.button}
          onPress={() => router.push('/story-selection')}
        >
          <Text style={styles.buttonText}>Start Adventure</Text>
        </Pressable>

        <Pressable
          style={styles.switchChildButton}
          onPress={() => router.push('/child-selection')}
        >
          <Text style={styles.switchChildText}>Switch Child</Text>
        </Pressable>
      </View>
    );
  }

  // Fallback while redirecting
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#ECA72C" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#333',
  },
  subtitle: {
    fontSize: 20,
    color: '#555',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 40,
  },
  button: {
    backgroundColor: '#ECA72C',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 30,
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  switchChildButton: {
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  switchChildText: {
    color: '#ECA72C',
    fontSize: 16,
    fontWeight: '600',
  },
});