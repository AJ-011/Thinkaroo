// app/story-selection.tsx

import { Link, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { STORIES_ENDPOINT, SESSIONS_ENDPOINT } from '../constants/api';
import { useAuth } from '../contexts/AuthContext';

type ChallengeSummary = {
  id: string;
};

type StorySummary = {
  id: string;
  title: string;
  summary?: string;
  theme?: string;
  duration?: string;
  goal?: string;
  challenges?: ChallengeSummary[];
};

type StoryProgress = {
  [storyId: string]: string[]; // Map of storyId to array of completed challenge IDs
};

const FALLBACK_STORIES: StorySummary[] = [
  {
    id: 'lost-chariot-wheel',
    title: 'The Lost Chariot Wheel',
    summary: 'A 7-day focus adventure with AJ and K.',
    theme: 'Focus & Perseverance',
    duration: '7 days',
  },
  {
    id: 'dragon',
    title: 'Kiara and the Dragon',
    summary: 'Help a shy dragon find their fire again.',
    theme: 'Courage & Empathy',
  },
  {
    id: 'space',
    title: 'A Rocket to the Moon',
    summary: 'Deliver moon mail on a brave space mission.',
    theme: 'Imagination & Exploration',
  },
  {
    id: 'nature',
    title: 'Forest of Whispers',
    summary: 'Listen closely to uncover forest secrets.',
    theme: 'Listening & Observation',
  },
  {
    id: 'surprise',
    title: 'Wheel of Wonders',
    summary: 'Spin for a brand-new surprise adventure.',
    theme: 'Creativity & Spontaneity',
  },
];

export default function StorySelectionScreen() {
  const { childProfile } = useAuth();
  const [stories, setStories] = useState<StorySummary[]>([]);
  const [progress, setProgress] = useState<StoryProgress>({});
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);

      // Fetch stories
      const storiesResponse = await fetch(STORIES_ENDPOINT);
      if (!storiesResponse.ok) {
        throw new Error('Failed to fetch stories');
      }
      const storiesData = await storiesResponse.json();
      const serverStories: StorySummary[] = Array.isArray(storiesData.stories)
        ? storiesData.stories
        : [];
      const finalStories = serverStories.length > 0 ? serverStories : FALLBACK_STORIES;
      setStories(finalStories);

      // Fetch progress for each story
      const progressMap: StoryProgress = {};
      await Promise.all(
        finalStories.map(async (story) => {
          try {
            const sessionResponse = await fetch(SESSIONS_ENDPOINT, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ storyId: story.id, childProfileId: childProfile?.id }),
            });
            if (sessionResponse.ok) {
              const sessionData = await sessionResponse.json();
              console.log(`Progress for ${story.id}:`, sessionData.session?.completedChallenges);
              progressMap[story.id] = sessionData.session?.completedChallenges || [];
            }
          } catch (err) {
            console.warn(`Failed to fetch session for ${story.id}:`, err);
            progressMap[story.id] = [];
          }
        })
      );

      setProgress(progressMap);
    } catch (error) {
      console.warn('Falling back to local story list:', error);
      setStories(FALLBACK_STORIES);
      Alert.alert(
        'Offline mode',
        'Could not reach the story library. Showing local stories instead.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [childProfile]);

  // Load data on mount
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reload progress when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('Story selection screen focused - reloading progress');
      loadData();
    }, [loadData])
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Choose today's story</Text>
      {isLoading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loaderText}>Loading adventures...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        >
          {stories.map((story) => (
            <Link
              key={story.id}
              href={{ pathname: '/story-player', params: { storyId: story.id } }}
              asChild
            >
              <Pressable style={styles.storyCard}>
                <Text style={styles.storyTitle}>{story.title}</Text>
                {story.summary ? (
                  <Text style={styles.storySummary}>{story.summary}</Text>
                ) : null}
                {Array.isArray(story.challenges) && story.challenges.length > 0 ? (
                  <View style={styles.progressContainer}>
                    <Text style={styles.progressLabel}>Progress:</Text>
                    <View style={styles.progressBoxes}>
                      {story.challenges.map((challenge, index) => {
                        const completedChallenges = progress[story.id] || [];
                        const isCompleted = completedChallenges.includes(challenge.id);
                        return (
                          <View
                            key={challenge.id}
                            style={[
                              styles.progressBox,
                              isCompleted ? styles.progressBoxCompleted : styles.progressBoxEmpty
                            ]}
                          />
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </Pressable>
            </Link>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    paddingHorizontal: 16,
    paddingTop: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderText: {
    marginTop: 12,
    fontSize: 16,
    color: '#1f2933',
  },
  listContainer: {
    paddingBottom: 32,
  },
  storyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  storyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 6,
    color: '#1f2933',
  },
  storySummary: {
    fontSize: 16,
    color: '#3d4a57',
    marginBottom: 12,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  progressLabel: {
    fontSize: 14,
    color: '#5a6b7b',
    marginRight: 8,
    fontWeight: '500',
  },
  progressBoxes: {
    flexDirection: 'row',
    gap: 6,
  },
  progressBox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
  },
  progressBoxCompleted: {
    backgroundColor: '#ECA72C',
    borderColor: '#ECA72C',
  },
  progressBoxEmpty: {
    backgroundColor: 'transparent',
    borderColor: '#d0d0d0',
  },
});
