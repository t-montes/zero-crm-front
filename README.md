# Zero-Click Voice CRM

A modern voice conversation interface with AI-powered responses using MediaRecorder API, speech-to-text, and text-to-speech.

## Features

- **Space-Key Conversation**: Hold Space to talk, release to send - get instant AI replies with audio playback!
- **Persistent Conversations**: Maintains conversation history with a persistent UUID per browser tab/session
- **Stunning Voice Bubble**: Beautiful animated bubble that reacts to recording, processing, and playback states
- **Full AI Integration**: Records audio → transcribes → processes with AI → synthesizes speech → plays back automatically
- **Multi-language Support**: Language selector in navbar (en-US, es-419, es-ES, fr-FR, de-DE, it-IT, pt-BR, ja-JP, zh-CN, ko-KR)
- **Audio Format**: Records in `audio/webm;codecs=opus`, receives replies in `audio/mpeg` (MP3)
- **Max Recording Time**: Auto-stops after 60 seconds to prevent excessive file sizes
- **Real-time Status**: Animated visual feedback for recording, uploading, processing, and done states
- **Conversation Display**: Shows both your transcript and AI reply in elegant cards
- **Modern UI**: Sleek dark theme with gradient animations and responsive layout

## Prerequisites

- Node.js (v14 or higher)
- A backend AI service running on `http://localhost:8080/process` that accepts:
  ```json
  {
    "audioContentB64": "base64-encoded-webm-audio",
    "languageCode": "en-US",
    "conversationId": "uuid-v4-string"
  }
  ```
  And returns:
  ```json
  {
    "transcript": "user's transcribed text",
    "replyText": "AI's text response",
    "audioB64": "base64-encoded-mp3-audio",
    "audioMime": "audio/mpeg"
  }
  ```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. (Optional) Configure backend URL:
   ```bash
   cp .env.example .env
   # Edit .env and set REACT_APP_PROCESS_URL if different from default
   ```

3. Start the development server:
   ```bash
   npm start
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. Select your preferred language from the dropdown in the navbar
2. **Press and hold Space** to start recording
3. Speak clearly into your microphone while holding Space (max 60 seconds)
4. **Release Space** to stop recording and automatically send to AI
5. Watch the beautiful voice bubble animate while processing:
   - 🎤 Red pulsing during recording
   - 🤖 Blue glowing halo while AI processes
6. Hear the AI's audio response automatically play back
7. See both your transcript and the AI's reply in elegant cards below
8. Press Space again to start a new conversation

## Environment Variables

- `REACT_APP_PROCESS_URL`: Backend AI service URL (default: `http://localhost:8080/process`)

## Browser Compatibility

- Chrome/Edge: Full support
- Firefox: Full support
- Safari (iOS 14.3+): Full support
- Older browsers: May not support MediaRecorder API

## Technical Details

### RecordOnce Component

The `RecordOnce` component handles:
- **Space-key recording** (hold to record, release to process)
- **Full conversation flow**: record → upload → AI process → audio playback
- **Persistent conversation ID**: Generates and stores a UUID in localStorage on first load, reuses it for all subsequent turns in the same tab/session
- **State management**: `idle | recording | uploading | processing | done | error`
- **Blob storage**: Keeps `lastBlob` for potential replay/reuse
- **Microphone access** via `getUserMedia`
- **Recording** with `MediaRecorder` API
- **Auto-playback**: Uses hidden `<audio>` element to play AI response
- **Automatic cleanup** on unmount
- **Max recording timer** (60s default with auto-stop)
- **Base64 encoding** for both input (webm) and output (mp3) audio
- **Error handling** for permissions, network, and browser support
- **Status updates** to animate the voice bubble in real-time

### Audio Format

- **Format**: WebM with Opus codec
- **Fallback**: Browser default (usually still Opus/WebM on modern browsers)
- **Size Limit Warning**: Shows warning if blob exceeds 15MB

### Voice Bubble Animation

The voice bubble provides beautiful visual feedback:
- **Idle**: Gentle pulsing gradient (purple/blue)
- **Recording**: Fast pulsing red gradient with animated layers
- **Processing**: Glowing blue halo effect while AI thinks
- **Done**: Returns to idle state, ready for next conversation
- **Responsive**: Scales beautifully on mobile devices

### Conversation Flow

1. **First load** → Generates unique UUID, stores in localStorage as `voice-crm-conversation-id`
2. **User speaks** (Space held) → Records audio as WebM/Opus
3. **User releases Space** → Uploads base64 audio + languageCode + conversationId to `/process` endpoint
4. **Backend processes**:
   - Uses conversationId to maintain conversation history (e.g., with Gemini)
   - Transcribes audio to text
   - Processes with AI including full history
   - Generates contextual text reply
   - Synthesizes speech (TTS) to MP3
5. **Frontend receives**:
   - User's transcript
   - AI's text reply (with context from previous turns)
   - AI's audio (base64 MP3)
6. **Auto-plays** audio response
7. **Displays** both transcript and reply in UI
8. **Subsequent turns** → Reuses same conversationId for continuous conversation

## Development

Run tests:
```bash
npm test
```

Build for production:
```bash
npm build
```

## Error Handling

The app gracefully handles various error scenarios:

- **No microphone**: Shows "No microphone found" error
- **Permission denied**: Prompts user to enable mic permissions
- **Backend unreachable**: Shows "Backend unreachable on :8080"
- **No audio response**: Shows text reply with toast "Couldn't synthesize speech"
- **Network errors**: Clear error messages with retry instructions
- **Max recording exceeded**: Auto-stops at 60 seconds and processes

## Backend Implementation Notes

Your backend should:
1. Accept `audioContentB64` (base64 WebM/Opus audio)
2. Accept `languageCode` (e.g., "en-US")
3. Accept `conversationId` (UUID v4 string) - use this to maintain conversation history
4. Transcribe audio using Speech-to-Text (e.g., Google Cloud STT)
5. Process transcript with AI (e.g., Gemini API) - maintain conversation history per conversationId
6. Generate speech from reply (e.g., Google Cloud TTS)
7. Return JSON with all four fields: `transcript`, `replyText`, `audioB64`, `audioMime`

### Conversation History Management

The backend should:
- Store conversation history per `conversationId` (in-memory cache, Redis, or database)
- Include previous messages when calling the AI API to maintain context
- Example with Gemini: maintain a chat session per conversationId
- Clear old conversations periodically to prevent memory leaks

## License

MIT
