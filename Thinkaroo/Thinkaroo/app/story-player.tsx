// app/story-player.tsx
import Slider from '@react-native-community/slider';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { STORIES } from '../data/stories';
import { API_BASE_URL } from '../constants/api';

type Cue = {
  time: number;
  type: 'sentence' | 'word';
  start: number;
  end: number;
  value: string;
};

type ChatMessage = {
  role: 'user' | 'model';
  text: string;
};

// Helper function to format time from milliseconds to MM:SS
const formatTime = (millis: number) => {
  if (!millis) return '00:00';
  const totalSeconds = millis / 1000;
  const seconds = Math.floor(totalSeconds % 60);
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}`;
};

export default function StoryPlayerScreen() {
  const router = useRouter();
  const { storyId } = useLocalSearchParams<{ storyId?: string }>();
  const story = storyId ? STORIES[storyId as keyof typeof STORIES] : undefined;

  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [durationMillis, setDurationMillis] = useState(0);
  const [positionMillis, setPositionMillis] = useState(0);
  const [hasPlayedOnce, setHasPlayedOnce] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Subtitle state
  const [cues, setCues] = useState<Cue[]>([]);
  const [storyText, setStoryText] = useState('');

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Load audio and cues when component mounts
  useEffect(() => {
    let soundInstance: Audio.Sound | null = null;

    const loadStoryData = async () => {
      if (!story || !storyId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setHasPlayedOnce(false);
      setPositionMillis(0);
      setLoadError(false);

      try {
        let audioSource;
        let useFallback = false;

        // Try to fetch cues from backend
        try {
          const cuesResponse = await fetch(`${API_BASE_URL}/api/stories/${storyId}/cues`);
          if (cuesResponse.ok) {
            const cueData = await cuesResponse.json();
            const sentenceCues = cueData.cues.filter((c: Cue) => c.type === 'sentence');
            setCues(sentenceCues);
            setStoryText(cueData.text || '');
            audioSource = { uri: `${API_BASE_URL}/api/stories/${storyId}/audio` };
          } else {
            useFallback = true;
          }
        } catch (err) {
          useFallback = true;
        }

        // Use placeholder audio if backend story not available
        if (useFallback) {
          console.log('Using placeholder audio for', storyId);
          audioSource = require('../assets/placeholder.m4a');
          setCues([]);
          setStoryText('This story is coming soon! Enjoy this placeholder audio.');
        }

        // Load audio
        const { sound, status } = await Audio.Sound.createAsync(
          audioSource,
          { shouldPlay: false }
        );

        soundInstance = sound;
        setSound(sound);

        if (status.isLoaded) {
          setDurationMillis(status.durationMillis || 0);

          sound.setOnPlaybackStatusUpdate((statusUpdate) => {
            if (!statusUpdate.isLoaded) return;

            setPositionMillis(statusUpdate.positionMillis);
            setIsPlaying(statusUpdate.isPlaying);

            if (statusUpdate.didJustFinish) {
              sound.stopAsync();
              setHasPlayedOnce(true);
            }
          });
        }
      } catch (error) {
        console.error('Error loading story:', error);
        setLoadError(true);
      } finally {
        setIsLoading(false);
      }
    };

    loadStoryData();

    return () => {
      if (soundInstance) {
        soundInstance.unloadAsync();
      }
    };
  }, [story, storyId]);

  // Find current subtitle using binary search
  const currentSubtitle = useMemo(() => {
    if (!cues.length) return '';

    let left = 0;
    let right = cues.length - 1;
    let result = '';

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      if (cues[mid].time <= positionMillis) {
        result = cues[mid].value;
        left = mid + 1;
      } else {
        right = mid - 1;
      }
    }

    return result;
  }, [positionMillis, cues]);

  const handlePlayPause = async () => {
    if (!sound) return;
    if (isPlaying) {
      await sound.pauseAsync();
    } else {
      await sound.playAsync();
    }
  };

  const handleSeek = async (value: number) => {
    if (!sound) return;
    await sound.setPositionAsync(value);
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isSendingChat) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setMessages((prev) => [...prev, { role: 'user', text: userMessage }]);
    setIsSendingChat(true);

    try {
      const history = messages.map((msg) => ({
        role: msg.role,
        parts: [{ text: msg.text }],
      }));

      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history,
          newMessage: userMessage,
          storyId: storyId,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setMessages((prev) => [...prev, { role: 'model', text: data.response }]);
      }
    } catch (error) {
      console.error('Chat error:', error);
    } finally {
      setIsSendingChat(false);
    }
  };

  if (isLoading || !story) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.storyTitle}>{story.title}</Text>
      <Image source={story.imageFile} style={styles.storyImage} />

      {/* Subtitle Display */}
      {currentSubtitle && (
        <View style={styles.subtitleBox}>
          <Text style={styles.subtitleText}>{currentSubtitle}</Text>
        </View>
      )}

      {/* Player Controls */}
      <View style={styles.playerContainer}>
        <Pressable onPress={handlePlayPause}>
          <Ionicons
            name={isPlaying ? 'pause-circle' : 'play-circle'}
            size={60}
            color="#333"
          />
        </Pressable>
        <Text style={styles.timeText}>{formatTime(positionMillis)}</Text>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={durationMillis}
          value={positionMillis}
          onSlidingComplete={handleSeek}
          minimumTrackTintColor="#888"
          maximumTrackTintColor="#ccc"
          thumbTintColor="#333"
        />
        <Text style={styles.timeText}>{formatTime(durationMillis)}</Text>
      </View>

      {/* Chat Interface */}
      <View style={styles.chatContainer}>
        <Text style={styles.chatTitle}>Ask Zuzu</Text>
        <ScrollView style={styles.chatMessages}>
          {messages.map((msg, idx) => (
            <View
              key={idx}
              style={[
                styles.chatMessage,
                msg.role === 'user' ? styles.userMessage : styles.aiMessage,
              ]}
            >
              <Text style={styles.messageText}>{msg.text}</Text>
            </View>
          ))}
        </ScrollView>
        <View style={styles.chatInputContainer}>
          <TextInput
            style={styles.chatInput}
            placeholder="Ask about the story..."
            value={chatInput}
            onChangeText={setChatInput}
            onSubmitEditing={handleSendMessage}
            editable={!isSendingChat}
          />
          <Pressable
            onPress={handleSendMessage}
            disabled={isSendingChat || !chatInput.trim()}
            style={styles.sendButton}
          >
            <Ionicons name="send" size={24} color="#333" />
          </Pressable>
        </View>
      </View>

      {/* Next Button */}
      <Pressable
        onPress={() =>
          router.replace({
            pathname: '/challenge',
            params: { storyId: story.id },
          })
        }
        disabled={!hasPlayedOnce}
        style={[styles.nextButton, !hasPlayedOnce && styles.disabledButton]}
      >
        <Text style={styles.nextButtonText}>Next</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5E5E5',
  },
  scrollContent: {
    padding: 20,
  },
  storyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  storyImage: {
    width: '90%',
    height: 200,
    borderRadius: 16,
    marginBottom: 20,
    alignSelf: 'center',
  },
  subtitleBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    minHeight: 60,
    justifyContent: 'center',
  },
  subtitleText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  playerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 20,
    marginBottom: 20,
  },
  slider: {
    flex: 1,
    marginHorizontal: 10,
  },
  timeText: {
    fontSize: 12,
    color: '#333',
    width: 40,
    textAlign: 'center',
  },
  chatContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  chatTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  chatMessages: {
    maxHeight: 200,
    marginBottom: 10,
  },
  chatMessage: {
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
    maxWidth: '80%',
  },
  userMessage: {
    backgroundColor: '#bbdefb',
    alignSelf: 'flex-end',
  },
  aiMessage: {
    backgroundColor: '#fff3e0',
    alignSelf: 'flex-start',
  },
  messageText: {
    fontSize: 14,
    color: '#333',
  },
  chatInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  sendButton: {
    padding: 8,
  },
  nextButton: {
    marginTop: 20,
    backgroundColor: '#ECA72C',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 30,
    alignSelf: 'center',
    marginBottom: 20,
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  nextButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
