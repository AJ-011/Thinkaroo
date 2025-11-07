// data/stories.ts
import type { AVPlaybackSource } from 'expo-av';
import type { ImageSourcePropType } from 'react-native';

type StoryContent = {
  id: string;
  title: string;
  audioFile: AVPlaybackSource;
  imageFile: ImageSourcePropType;
};

export const STORIES: Record<string, StoryContent> = {
  dragon: {
    id: 'dragon',
    title: 'Kiara and the Dragon',
    audioFile: require('../assets/placeholder.m4a'),
    imageFile: require('../assets/images/icon.png'),
  },
  space: {
    id: 'space',
    title: 'A Rocket to the Moon',
    audioFile: require('../assets/placeholder.m4a'),
    imageFile: require('../assets/images/icon.png'),
  },
  nature: {
    id: 'nature',
    title: 'Forest of Whispers',
    audioFile: require('../assets/placeholder.m4a'),
    imageFile: require('../assets/images/icon.png'),
  },
  surprise: {
    id: 'surprise',
    title: 'Wheel of Wonders',
    audioFile: require('../assets/placeholder.m4a'),
    imageFile: require('../assets/images/icon.png'),
  },
  'lost-chariot-wheel': {
    id: 'lost-chariot-wheel',
    title: 'The Lost Chariot Wheel',
    audioFile: require('../assets/placeholder.m4a'),
    imageFile: require('../assets/images/icon.png'),
  },
};
