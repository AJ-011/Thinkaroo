// app/challenge.tsx

import { useLocalSearchParams, useRouter } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  API_BASE_URL,
  CHAT_ENDPOINT,
  SESSIONS_ENDPOINT,
} from '../constants/api';
import { useDemoAuth } from '../contexts/AuthContext';

type Message = {
  role: 'user' | 'model';
  parts: [{ text: string }];
};

type StoryNarrative = {
  text: string;
  audioUrl?: string;
};

type Challenge = {
  id: string;
  order_index: number;
  title: string;
  summary?: string;
  steps: string[];
  extension?: string;
  lesson?: string;
  duration?: string;
};

type StoryWithChallenges = {
  id: string;
  title: string;
  summary?: string;
  theme?: string;
  duration?: string;
  goal?: string;
  moral?: string;
  narrative?: StoryNarrative;
  challenges: Challenge[];
};

type Session = {
  id: string;
  story_id: string;
  child_profile_id: string;
  current_challenge_index: number;
  completedChallenges: string[];
  status: 'in_progress' | 'completed';
  started_at: string;
  completed_at: string | null;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
};

type SessionResponse = {
  session: Session;
  story: StoryWithChallenges;
};

export default function ChallengeScreen() {
  const router = useRouter();
  const { storyId } = useLocalSearchParams<{ storyId?: string }>();
  const { childProfile } = useDemoAuth();
  const scrollViewRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<Message[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [inputText, setInputText] = useState('');

  const [session, setSession] = useState<Session | null>(null);
  const [story, setStory] = useState<StoryWithChallenges | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [viewingChallengeIndex, setViewingChallengeIndex] = useState(0);
  const [isReviewMode, setIsReviewMode] = useState(false);

  const orderedChallenges = useMemo(() => {
    if (!story) return [];
    return [...story.challenges].sort((a, b) => a.order_index - b.order_index);
  }, [story]);

  const currentChallenge = useMemo(() => {
    console.log('orderedChallenges:', orderedChallenges.length, 'viewingIndex:', viewingChallengeIndex);
    if (!orderedChallenges.length) {
      console.log('No ordered challenges!');
      return undefined;
    }
    if (
      viewingChallengeIndex < 0 ||
      viewingChallengeIndex >= orderedChallenges.length
    ) {
      console.log('Index out of bounds, returning first challenge');
      return orderedChallenges[0];
    }
    const challenge = orderedChallenges[viewingChallengeIndex];
    console.log('Current challenge:', challenge?.title);
    return challenge;
  }, [orderedChallenges, viewingChallengeIndex]);

  const totalChallenges = orderedChallenges.length;
  const sessionCompleted =
    (session && session.status === 'completed') ||
    (!!session && session.current_challenge_index >= totalChallenges);
  const showCompletionScreen = sessionCompleted && !isReviewMode;
  const canGoPrevious = viewingChallengeIndex > 0;
  const canGoNext = viewingChallengeIndex < totalChallenges - 1;
  const isViewingCurrent =
    session != null &&
    !sessionCompleted &&
    viewingChallengeIndex === session.current_challenge_index;
  const completedCount = session ? session.completedChallenges.length : 0;
  const hasMessages = messages.length > 0 || isThinking;

  const initializeSession = useCallback(async () => {
    if (!storyId) {
      Alert.alert(
        'Missing story',
        'We could not find the story you selected. Returning to story selection.',
        [{ text: 'Okay', onPress: () => router.replace('/story-selection') }]
      );
      return;
    }

    setIsLoadingSession(true);
    try {
      const response = await fetch(SESSIONS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          storyId,
          childProfileId: childProfile?.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create or load the session.');
      }

      const data: SessionResponse = await response.json();
      console.log('Session data:', JSON.stringify(data.session, null, 2));
      console.log('Story data:', JSON.stringify(data.story, null, 2));
      console.log('Challenges count:', data.story?.challenges?.length);
      setSession(data.session);
      setStory(data.story);
    } catch (error) {
      console.error('Failed to load session', error);
      Alert.alert(
        'Connection issue',
        'We could not start the challenge. Check your connection and try again.',
        [{ text: 'Back', onPress: () => router.replace('/story-selection') }]
      );
    } finally {
      setIsLoadingSession(false);
    }
  }, [router, storyId]);

  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  useEffect(() => {
    setMessages([]);
    setInputText('');
    setIsReviewMode(false);
  }, [storyId]);

useEffect(() => {
  if (session) {
    const maxIndex = Math.max(orderedChallenges.length - 1, 0);
    const targetIndex = sessionCompleted
      ? maxIndex
      : Math.min(
          Math.max(session.current_challenge_index, 0),
          maxIndex
        );
    setViewingChallengeIndex(targetIndex);
    if (!sessionCompleted) {
      setIsReviewMode(false);
    }
  }
}, [session, orderedChallenges.length, sessionCompleted]);

  const getAIResponse = useCallback(
    async (chatHistory: Message[]) => {
      setIsThinking(true);

      try {
        const lastMessage = chatHistory[chatHistory.length - 1];
        const history = chatHistory.slice(0, -1);

        const response = await fetch(CHAT_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            history,
            newMessage: lastMessage.parts[0].text,
            storyId: storyId,
          }),
        });

        if (!response.ok) {
          throw new Error('Server error');
        }

        const data = await response.json();
        const aiMessage: Message = {
          role: 'model',
          parts: [{ text: data.response }],
        };
        setMessages((prev) => [...prev, aiMessage]);
      } catch (error) {
        console.error('Error connecting to server:', error);
        Alert.alert(
          'Connection Error',
          'Could not get a response from the AI. Try again in a moment.'
        );
      } finally {
        setIsThinking(false);
        setTimeout(
          () => scrollViewRef.current?.scrollToEnd({ animated: true }),
          120
        );
      }
    },
    [scrollViewRef, storyId]
  );

  const handleSendMessage = useCallback(() => {
    if (!inputText.trim()) return;

    const userMessage: Message = {
      role: 'user',
      parts: [{ text: inputText.trim() }],
    };
    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    getAIResponse(updatedMessages);
    setInputText('');
    setTimeout(
      () => scrollViewRef.current?.scrollToEnd({ animated: true }),
      120
    );
  }, [getAIResponse, inputText, messages]);

  const handleAdvanceChallenge = useCallback(async () => {
    if (!session || !currentChallenge || !story || sessionCompleted) {
      return;
    }

    if (!isViewingCurrent) {
      setViewingChallengeIndex(session.current_challenge_index);
      return;
    }

    const isFinalChallenge =
      session.current_challenge_index >= totalChallenges - 1;

    setIsAdvancing(true);

    try {
      const response = await fetch(`${SESSIONS_ENDPOINT}/${session.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          completedChallengeId: currentChallenge.id,
          currentChallengeIndex: isFinalChallenge
            ? totalChallenges
            : session.current_challenge_index + 1,
          status: isFinalChallenge ? 'completed' : 'in_progress',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update the session.');
      }

      const data: SessionResponse = await response.json();
      setSession(data.session);
      setStory(data.story);

      if (isFinalChallenge) {
        Alert.alert(
          'Token Collected!',
          'Great job! You finished every challenge for this story.',
          [
            {
              text: 'Choose another story',
              onPress: () => router.push('/story-selection'),
            },
            {
              text: 'Stay here',
              style: 'cancel',
            },
          ],
          { cancelable: false }
        );
      } else {
        setTimeout(
          () => scrollViewRef.current?.scrollToEnd({ animated: true }),
          120
        );
      }
    } catch (error) {
      console.error('Failed to update session', error);
      Alert.alert(
        'Save failed',
        'We could not save your progress. Please try again.'
      );
    } finally {
      setIsAdvancing(false);
    }
  }, [
    currentChallenge,
    router,
    session,
    sessionCompleted,
    isViewingCurrent,
    story,
    totalChallenges,
  ]);

  if (isLoadingSession) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Getting your challenge ready...</Text>
      </SafeAreaView>
    );
  }

  if (!story || !session) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.loadingText}>
          We had trouble loading this story. Please head back and try again.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.replace('/story-selection')}
        >
          <Text style={styles.primaryButtonText}>Go to Story Selection</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (showCompletionScreen) {
    return (
      <SafeAreaView
        style={[
          styles.completedContainer,
          { paddingTop: insets.top + 24 },
        ]}
      >
        <Text style={styles.completedStoryTitle}>{story.title}</Text>
        <Text style={styles.completedTitle}>All challenges complete!</Text>
        <Text style={styles.completedSubtitle}>
          You can revisit the chat anytime or pick a new adventure.
        </Text>
        {story.moral ? (
          <Text style={styles.completedMoral}>{story.moral}</Text>
        ) : null}
        <Pressable
          style={[styles.primaryButton, styles.completedButton, styles.reviewButton]}
          onPress={() => {
            setIsReviewMode(true);
            setViewingChallengeIndex(0);
          }}
        >
          <Text style={styles.primaryButtonText}>Review challenges</Text>
        </Pressable>
        <Pressable
          style={[styles.primaryButton, styles.completedButton]}
          onPress={() => router.push('/story-selection')}
        >
          <Text style={styles.primaryButtonText}>Choose another story</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={26} color="#1f2933" />
          </Pressable>
          <Text style={styles.storyTitle} numberOfLines={1}>
            {story.title}
          </Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.challengeNavRow}>
          <Pressable
            onPress={() =>
              setViewingChallengeIndex((prev) => Math.max(prev - 1, 0))
            }
            disabled={!canGoPrevious}
            style={[
              styles.navButton,
              !canGoPrevious && styles.navButtonDisabled,
            ]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name="chevron-back"
              size={20}
              color={canGoPrevious ? '#1f2933' : '#9ca3af'}
            />
          </Pressable>
          <View style={styles.progressBoxesContainer}>
            {orderedChallenges.map((challenge, index) => {
              const isCompleted = session?.completedChallenges.includes(challenge.id) || false;
              const isCurrent = index === viewingChallengeIndex;
              return (
                <View key={challenge.id} style={styles.challengeProgressBoxWrapper}>
                  {isCurrent && (
                    <Image
                      source={require('../assets/images/thinkaroo-face.png')}
                      style={styles.kangarooIndicator}
                      resizeMode="contain"
                    />
                  )}
                  {!isCurrent && (
                    <View
                      style={[
                        styles.challengeProgressBox,
                        isCompleted ? styles.challengeProgressBoxCompleted : styles.challengeProgressBoxEmpty,
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>
          <Pressable
            onPress={() =>
              setViewingChallengeIndex((prev) =>
                Math.min(prev + 1, totalChallenges - 1)
              )
            }
            disabled={!canGoNext}
            style={[
              styles.navButton,
              !canGoNext && styles.navButtonDisabled,
            ]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name="chevron-forward"
              size={20}
              color={canGoNext ? '#1f2933' : '#9ca3af'}
            />
          </Pressable>
        </View>
        {currentChallenge ? (
          <View style={styles.challengeCard}>
            <Text style={styles.challengeName}>{currentChallenge.title}</Text>
            {currentChallenge.summary ? (
              <Text style={styles.challengeSummary}>
                {currentChallenge.summary}
              </Text>
            ) : null}
            <View style={styles.stepList}>
              {currentChallenge.steps.map((step, index) => (
                <View
                  style={styles.stepItem}
                  key={`${currentChallenge.id}-step-${index}`}
                >
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepNumber}>{index + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.chatContainer}>
        <Text style={styles.chatHeading}>Ask Zuzu</Text>
        <ScrollView
          style={styles.messageList}
          ref={scrollViewRef}
          contentContainerStyle={{ paddingVertical: 10 }}
        >
          {messages.map((msg, index) => (
            <View
              key={`${msg.role}-${index}`}
              style={[
                styles.messageBubble,
                msg.role === 'user'
                  ? styles.userBubble
                  : styles.assistantBubble,
              ]}
            >
              <Text
                style={
                  msg.role === 'user'
                    ? styles.userMessageText
                    : styles.assistantMessageText
                }
              >
                {msg.parts[0].text}
              </Text>
            </View>
          ))}
          {isThinking && (
            <View style={[styles.messageBubble, styles.assistantBubble]}>
              <ActivityIndicator size="small" color="#333" />
            </View>
          )}
        </ScrollView>
      </View>

      <View
        style={[styles.inputContainer, { paddingBottom: insets.bottom || 10 }]}
      >
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask about the story..."
            placeholderTextColor="#9ca3af"
            editable={!isThinking && !isAdvancing}
          />
          <Pressable
            style={[
              styles.sendButton,
              (!inputText.trim() || isThinking || isAdvancing) &&
                styles.sendButtonDisabled,
            ]}
            disabled={!inputText.trim() || isThinking || isAdvancing}
            onPress={handleSendMessage}
          >
            <Ionicons name="send" size={20} color="#ffffff" />
          </Pressable>
        </View>
      </View>

      <Pressable
        style={[
          styles.primaryButton,
          (isAdvancing ||
            !currentChallenge ||
            !isViewingCurrent ||
            sessionCompleted) &&
            styles.primaryButtonDisabled,
        ]}
        disabled={
          isAdvancing ||
          !currentChallenge ||
          !isViewingCurrent ||
          sessionCompleted
        }
        onPress={handleAdvanceChallenge}
      >
        {isAdvancing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Mark challenge complete</Text>
        )}
      </Pressable>

      <Text style={styles.serverHint}>
        Connected to {API_BASE_URL.replace(/^https?:\/\//, '')}
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    paddingHorizontal: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E5E5E5',
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    textAlign: 'center',
    color: '#1f2933',
  },
  completedContainer: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    paddingHorizontal: 24,
    paddingBottom: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  completedStoryTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  header: {
    paddingVertical: 16,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  headerSpacer: {
    width: 32,
  },
  storyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    flex: 1,
  },
  challengeTitle: {
    fontSize: 18,
    textAlign: 'center',
    color: '#1f2933',
    marginTop: 16,
  },
  progressBoxesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  challengeProgressBoxWrapper: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeProgressBox: {
    width: 18,
    height: 18,
    borderRadius: 3,
    borderWidth: 2,
  },
  challengeProgressBoxCompleted: {
    backgroundColor: '#ECA72C',
    borderColor: '#ECA72C',
  },
  challengeProgressBoxEmpty: {
    backgroundColor: 'transparent',
    borderColor: '#d0d0d0',
  },
  kangarooIndicator: {
    width: 30,
    height: 30,
  },
  challengeNavRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  navButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
    marginHorizontal: 12,
  },
  navButtonDisabled: {
    backgroundColor: '#e5e7eb',
    shadowOpacity: 0,
    elevation: 0,
  },
  challengeCard: {
    marginTop: 16,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  challengeName: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  challengeSummary: {
    marginTop: 8,
    fontSize: 16,
    textAlign: 'center',
    color: '#3d4a57',
  },
  challengeMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 10,
  },
  challengeMetaTag: {
    fontSize: 12,
    color: '#374151',
    backgroundColor: '#fce7f3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 6,
  },
  stepList: {
    marginTop: 16,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ECA72C',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 4,
  },
  stepNumber: {
    color: '#ffffff',
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
    fontSize: 16,
    color: '#1f2933',
  },
  callout: {
    marginTop: 16,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 14,
  },
  lessonCallout: {
    backgroundColor: '#fff7ed',
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  calloutLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0f172a',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  calloutText: {
    fontSize: 15,
    color: '#1f2933',
  },
  progressText: {
    marginTop: 12,
    fontSize: 14,
    textAlign: 'center',
    color: '#5a6b7b',
  },
  chatContainer: {
    marginTop: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 15,
    padding: 15,
    marginBottom: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  chatHeading: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  messageList: {
    maxHeight: 200,
    paddingHorizontal: 4,
    backgroundColor: 'transparent',
    marginBottom: 10,
  },
  messageBubble: {
    padding: 10,
    borderRadius: 10,
    maxWidth: '80%',
    marginVertical: 4,
  },
  userBubble: {
    backgroundColor: '#bbdefb',
    alignSelf: 'flex-end',
  },
  assistantBubble: {
    backgroundColor: '#fff3e0',
    alignSelf: 'flex-start',
  },
  userMessageText: {
    fontSize: 14,
    color: '#333',
  },
  assistantMessageText: {
    fontSize: 14,
    color: '#333',
  },
  inputContainer: {
    paddingHorizontal: 4,
    paddingTop: 0,
    backgroundColor: '#E5E5E5',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingLeft: 15,
    paddingRight: 8,
    paddingVertical: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    marginRight: 10,
    fontSize: 14,
    color: '#333',
  },
  sendButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc',
  },
  primaryButton: {
    marginTop: 16,
    backgroundColor: '#ECA72C',
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: 'center',
    alignSelf: 'center',
    width: '100%',
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  completedButton: {
    marginTop: 24,
    width: '100%',
  },
  reviewButton: {
    backgroundColor: '#ECA72C',
    marginBottom: 12,
  },
  completedTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 12,
    textAlign: 'center',
  },
  completedSubtitle: {
    marginTop: 8,
    fontSize: 16,
    textAlign: 'center',
    color: '#3d4a57',
    maxWidth: 320,
  },
  completedMoral: {
    marginTop: 16,
    fontSize: 16,
    textAlign: 'center',
    color: '#1f2933',
    maxWidth: 340,
  },
  serverHint: {
    marginTop: 8,
    fontSize: 12,
    textAlign: 'center',
    color: '#6b7a89',
  },
});


