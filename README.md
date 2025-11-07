# Thinkaroo

An interactive storytelling app for children featuring AI-powered assistance, audio narration, and educational challenges.

## Overview

Thinkaroo combines engaging stories with interactive challenges to help children develop focus, creativity, and problem-solving skills. Each story features:
- Professional audio narration with synchronized subtitles
- AI chat assistant (Zuzu) to answer questions about the story
- Multi-day challenge activities
- Progress tracking with visual indicators

## Features

- 📖 Multiple story adventures with different themes (focus, courage, creativity)
- 🎧 High-quality audio narration generated with AWS Polly
- 💬 AI-powered story companion (Zuzu) using Google Gemini
- 🎯 Interactive daily challenges with step-by-step guidance
- 📊 Progress tracking across stories with visual box indicators
- 🦘 Thinkaroo kangaroo mascot shows current challenge
- 🎨 Beautiful, child-friendly UI with consistent design

## Tech Stack

**Frontend:**
- React Native with Expo SDK 53
- TypeScript
- Expo Router (file-based navigation)
- Expo AV (audio playback)
- React Native Safe Area Context

**Backend:**
- Node.js + Express 5
- Google Gemini AI (for chat)
- AWS Polly (text-to-speech generation)
- JSON file-based storage (sessions & challenges)

## Prerequisites

Before you begin, ensure you have the following installed:
- **Node.js 18+** and npm
- **Expo CLI**: `npm install -g expo-cli` (or use `npx expo`)
- For iOS development: macOS with Xcode
- For Android development: Android Studio

You'll also need:
- **Google Gemini API key** - [Get it here](https://makersuite.google.com/app/apikey)
- **AWS account with Polly access** (only needed for generating new story audio)

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd thinkaroo-project
```

### 2. Backend Setup

Navigate to the backend directory and install dependencies:

```bash
cd Thinkaroo-backend
npm install
```

Create a `.env` file in the `Thinkaroo-backend` directory:

```bash
cp .env.example .env
```

Edit the `.env` file and add your credentials:

```env
# Required: Google Gemini AI API Key
GEMINI_API_KEY=your_actual_gemini_api_key_here

# Optional: AWS Polly Configuration (only needed for generating new story audio)
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_REGION=us-east-1
POLLY_VOICE_ID=Joanna
POLLY_ENGINE=neural
```

Start the backend server:

```bash
npm start
```

The server will run on `http://localhost:3000`. You should see:
```
dYs? Server is running on http://localhost:3000
```

### 3. Frontend Setup

Open a new terminal and navigate to the frontend directory:

```bash
cd Thinkaroo/Thinkaroo
npm install
```

Create a `.env` file in the `Thinkaroo/Thinkaroo` directory:

```bash
cp .env.example .env
```

Edit the `.env` file and configure the API URL based on your platform:

```env
# Choose the appropriate URL for your setup:

# For Android Emulator (recommended default):
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3000

# For iOS Simulator:
# EXPO_PUBLIC_API_BASE_URL=http://localhost:3000

# For Physical Device (replace with your computer's local IP):
# EXPO_PUBLIC_API_BASE_URL=http://192.168.1.X:3000
```

Start the Expo development server:

```bash
npx expo start
```

Then choose your platform:
- Press `a` for Android emulator
- Press `i` for iOS simulator
- Press `w` for web browser
- Scan the QR code with Expo Go app on a physical device

## Configuration

### Finding Your Computer's Local IP Address

If testing on a physical device, you need your computer's local IP address:

**On macOS/Linux:**
```bash
ifconfig | grep "inet "
# Look for an address like 192.168.1.X
```

**On Windows:**
```bash
ipconfig
# Look for IPv4 Address under your active network adapter
```

Update the `.env` file with your IP:
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.X:3000
```

### API Base URL Quick Reference

| Platform | URL to Use |
|----------|------------|
| Android Emulator | `http://10.0.2.2:3000` |
| iOS Simulator | `http://localhost:3000` |
| Physical Device | `http://YOUR_COMPUTER_IP:3000` |
| Production | Use your deployed backend URL |

**Important:** Make sure both your computer and mobile device are on the same WiFi network when testing on a physical device.

## Project Structure

```
thinkaroo-project/
├── Thinkaroo/
│   └── Thinkaroo/                    # React Native Frontend
│       ├── app/                       # Expo Router screens
│       │   ├── index.tsx              # Welcome screen
│       │   ├── story-selection.tsx    # Story list with progress
│       │   ├── story-player.tsx       # Audio player with subtitles & chat
│       │   ├── challenge.tsx          # Daily challenge interface
│       │   └── _layout.tsx            # Navigation layout
│       ├── assets/                    # Images, fonts, placeholder audio
│       │   └── images/
│       │       └── thinkaroo-face.png # Kangaroo mascot
│       ├── components/                # Reusable React components
│       ├── constants/
│       │   └── api.ts                 # Centralized API configuration
│       ├── data/
│       │   └── stories.ts             # Local story definitions
│       ├── .env                       # Environment variables (not in git)
│       ├── .env.example               # Template for .env
│       └── package.json
│
└── Thinkaroo-backend/                 # Node.js Express Backend
    ├── data/
    │   ├── challenges.js              # Story & challenge definitions
    │   ├── sessions.json              # User session data (gitignored)
    │   └── sessionsStore.js           # Session CRUD operations
    ├── scripts/
    │   └── generateStoryAssets.js     # AWS Polly TTS generator
    ├── stories/                        # Story text files
    │   └── lost-chariot-wheel.txt
    ├── story-assets/                   # Generated audio & subtitle cues
    │   ├── lost-chariot-wheel.mp3
    │   └── lost-chariot-wheel.json    # Subtitle timing data
    ├── .env                           # Environment variables (not in git)
    ├── .env.example                   # Template for .env
    ├── package.json
    └── server.js                      # Main Express server
```

## API Documentation

### Base URL
```
http://localhost:3000
```

### Endpoints

#### Stories

**GET /api/stories**
- Returns list of all available stories
- Response: `{ stories: StorySummary[] }`

**GET /api/stories/:storyId**
- Returns details for a specific story
- Response: `{ story: Story }`

**GET /api/stories/:storyId/audio**
- Streams the audio file for the story
- Response: Audio file (MP3)

**GET /api/stories/:storyId/cues**
- Returns subtitle timing data
- Response: `{ cues: Cue[], text: string }`

#### Sessions

**POST /api/sessions**
- Create or retrieve a session for a user and story
- Body: `{ storyId: string, userId: string }`
- Response: `{ session: Session }`

**GET /api/sessions/:sessionId**
- Get session details
- Response: `{ session: Session }`

**PATCH /api/sessions/:sessionId**
- Update session progress
- Body: `{ currentChallengeIndex?, completedChallenges?, status? }`
- Response: `{ session: Session }`

#### Chat (AI Assistant)

**POST /api/chat**
- Send a message to Zuzu, the AI assistant
- Body:
  ```json
  {
    "history": [{ "role": "user|model", "parts": [{ "text": "..." }] }],
    "newMessage": "What happened in the story?",
    "storyId": "lost-chariot-wheel"
  }
  ```
- Response: `{ response: string }`

## Generating New Story Assets

To create audio narration and subtitle timing for a new story:

### 1. Create the Story Text File

Create a plain text file in `Thinkaroo-backend/stories/` with your story content:

```txt
The morning sun painted the valley in shades of gold...
```

### 2. Run the Generation Script

```bash
cd Thinkaroo-backend
npm run generate-story-assets -- \
  --input ./stories/your-story.txt \
  --title "Your Story Title" \
  --voice Joanna \
  --output story-assets
```

**Options:**
- `--input`: Path to story text file
- `--title`: Story title (used for filename)
- `--voice`: AWS Polly voice ID (default: Joanna)
- `--output`: Output directory (default: story-assets)

This generates:
- `story-assets/your-story.mp3` - Audio narration
- `story-assets/your-story.json` - Subtitle timing data with cues

### 3. Add Story to Backend

Edit `Thinkaroo-backend/data/challenges.js` and add your story to the `stories` array with challenges.

### 4. Add Story to Frontend

Edit `Thinkaroo/Thinkaroo/data/stories.ts` and add the story definition.

## Troubleshooting

### App Can't Connect to Backend

**Symptom:** "Connection Error" or "Could not reach the story library"

**Solutions:**
1. Verify backend is running:
   ```bash
   cd Thinkaroo-backend && npm start
   ```
2. Check `EXPO_PUBLIC_API_BASE_URL` in frontend `.env` matches your setup
3. For Android emulator, must use `http://10.0.2.2:3000` (not `localhost`)
4. For physical device, ensure both devices are on the same WiFi network
5. Check if firewall is blocking port 3000
6. Restart the Expo dev server: `r` in the terminal

### Audio Won't Play

**Symptom:** Story loads but no audio plays

**Solutions:**
1. Verify story has generated audio files in `story-assets/`
2. Test backend audio endpoint in browser:
   ```
   http://localhost:3000/api/stories/lost-chariot-wheel/audio
   ```
3. Check mobile device volume and silent mode
4. Check backend console for errors
5. Ensure audio file format is supported (MP3)

### AI Chat Not Responding

**Symptom:** "Could not get response from AI" or chat shows loading indefinitely

**Solutions:**
1. Verify `GEMINI_API_KEY` is set in backend `.env`
2. Check API key is valid at [Google AI Studio](https://makersuite.google.com/app/apikey)
3. Check backend console for error messages:
   ```
   Error communicating with Gemini: [error details]
   ```
4. Verify internet connection
5. Check if you've hit API rate limits

### Progress Not Saving

**Symptom:** Completed challenges don't show as green boxes

**Solutions:**
1. Check `Thinkaroo-backend/data/sessions.json` exists
2. Verify write permissions on the file
3. Check backend console for session update errors
4. Ensure userId is consistent ("demo-user" by default)
5. Clear app data and restart

### Android Emulator Connection Issues

**Symptom:** App loads but can't reach backend on Android

**Solutions:**
- Must use `10.0.2.2` instead of `localhost`
- Verify `.env` has: `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3000`
- Restart emulator if issue persists
- Check Android emulator networking settings

### Subtitle Timing Issues

**Symptom:** Subtitles don't sync with audio

**Solutions:**
1. Regenerate story assets with the generation script
2. Verify `story-assets/[story-id].json` exists and has valid cue data
3. Check audio file matches the generated cues
4. Ensure subtitle cues are in chronological order

## Development

### Running in Development Mode

**Backend:**
```bash
cd Thinkaroo-backend
npm start  # Uses nodemon for auto-reload
```

**Frontend:**
```bash
cd Thinkaroo/Thinkaroo
npx expo start  # Start with cache clear: npx expo start -c
```

### Available Scripts

**Backend:**
- `npm start` - Start server with nodemon (auto-reload)
- `npm run generate-story-assets` - Generate audio and cues for stories

**Frontend:**
- `npx expo start` - Start Expo dev server
- `npx expo start --android` - Start and open Android
- `npx expo start --ios` - Start and open iOS
- `npx expo start --web` - Start web version

## Known Limitations

- **Session Storage:** Sessions are stored in a JSON file, not a database. If `sessions.json` is deleted, all progress is lost.
- **No Authentication:** Uses a default "demo-user" for all sessions. No user accounts or login system.
- **Single Story Available:** Only "The Lost Chariot Wheel" has full audio assets. Other stories use placeholder audio.
- **No Offline Mode:** Requires active backend connection. App won't work offline.
- **No Push Notifications:** No reminders for daily challenges.
- **No Parental Dashboard:** No way for parents to view child's progress.
- **Manual Story Generation:** New story audio must be pre-generated using AWS Polly script.

## Future Enhancements

- [ ] User authentication and accounts
- [ ] Database integration (PostgreSQL/MongoDB)
- [ ] Parent dashboard with progress tracking
- [ ] More stories and challenges
- [ ] Offline mode with local caching
- [ ] Push notifications for daily challenges
- [ ] Multi-language support
- [ ] Story recommendations based on progress
- [ ] Rewards and achievement system
- [ ] Text-to-speech on-demand (no pre-generation)

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

Please ensure:
- Code follows existing style and conventions
- TypeScript types are properly defined
- New features are documented in README
- No sensitive data (API keys) is committed

## Security Notes

- **Never commit `.env` files** - They contain sensitive API keys
- **Revoke exposed keys immediately** if accidentally committed
- Use `.env.example` as a template for other developers
- Keep dependencies updated for security patches

## License

[Add your license here - e.g., MIT, Apache 2.0, etc.]

## Credits

- **Stories:** [Add author credits]
- **Voice Narration:** AWS Polly (Joanna voice, neural engine)
- **AI Assistant:** Google Gemini 2.5 Flash
- **UI Framework:** React Native + Expo
- **Icons:** Ionicons
- **Mascot:** Thinkaroo the Kangaroo

## Support

For questions, issues, or feature requests:
- Open an issue on GitHub
- [Add contact email or Discord]
- [Add documentation website if available]

---

**Built with ❤️ for curious young minds**
