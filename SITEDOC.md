# SiteDoc — Construction Site Photo Documentation App

> React Native · Expo Go · Firebase · Problem Card 2: Construction Site Photo Chaos

---

## What This App Does

SiteDoc solves the documentation chaos faced by small trades businesses (plumbers, HVAC technicians, roofers, electricians). Field workers capture photos and voice notes on-site, assign them to a job, and office staff can search and retrieve evidence instantly — no more digging through WhatsApp chats or email folders.

### The 4-Step Workflow (from Problem Card)

| Step | What Happens | Screen |
|------|-------------|--------|
| 1 | Work is done on site | — |
| 2 | Capture photo or voice note | **Capture Screen** |
| 3 | Assign to the right job/customer | **Capture → Job Picker** |
| 4 | Office finds evidence later | **Search Screen** |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React Native (Expo SDK 51) |
| Runtime | Expo Go (no custom native build needed) |
| Database | Firebase Firestore |
| File Storage | Firebase Storage |
| Authentication | Firebase Auth (Email/Password) |
| Navigation | React Navigation v6 (Stack + Bottom Tabs) |
| Camera | expo-camera (CameraView API) |
| Audio | expo-av (Audio.Recording) |
| Gallery | expo-image-picker |
| Icons | @expo/vector-icons (Ionicons) |

---

## Project Structure

```
ConstructionSitePhotosChallenge/
├── App.js                        # Root: navigation + auth guard
├── firebase.js                   # Firebase init (fill in your config here)
├── app.json                      # Expo config + permissions
├── package.json
├── babel.config.js
└── src/
    ├── theme.js                  # Colors, job types, constants
    ├── context/
    │   └── AuthContext.js        # useAuth() hook
    ├── screens/
    │   ├── AuthScreen.js         # Sign in / Register
    │   ├── HomeScreen.js         # Jobs list with filters
    │   ├── NewJobScreen.js       # Create a new job
    │   ├── JobDetailScreen.js    # Photos + voice notes for a job
    │   ├── CaptureScreen.js      # Camera / gallery / voice recorder
    │   └── SearchScreen.js       # Search across all jobs
    └── components/
        ├── JobCard.js            # Job summary card
        └── MediaCard.js          # Photo or voice note card
```

---

## Screens

### Auth Screen
- Email/password login and registration
- Saves user profile to Firestore on first register
- Persists session via AsyncStorage (stays logged in)

### Home Screen (Jobs Tab)
- Real-time list of all jobs via Firestore `onSnapshot`
- Filter by: All / Active / Completed
- Floating `+` button → New Job
- Shows media count, job type badge, status, date

### New Job Screen
- Fields: Job Title, Customer Name, Site Address, Job Type, Notes
- Job types: Plumbing, HVAC, Roofing, Electrical, Other
- Saves to Firestore with `createdAt` timestamp

### Job Detail Screen
- Shows all photos and voice notes for the job
- Tap status badge to toggle Active ↔ Completed
- Stats row: total items, photos count, voice notes count
- Share Report button — exports a plain-text summary via native share sheet
- Floating camera button → goes directly to Capture with this job pre-selected
- Delete any media item (removes from Storage + Firestore)

### Capture Screen
Three capture modes, all Expo Go compatible:

**Camera**
- Full-screen live camera preview
- Flip front/back camera
- Tap shutter → photo saved locally

**Gallery**
- Opens native photo picker
- Select any existing photo

**Voice Note**
- Record button starts/stops recording
- Live timer display
- Recording stored as `.m4a`

After any capture → assign to a job → add optional text note → upload to Firebase Storage → save metadata to Firestore.

### Search Screen
- Text search across: job title, customer name, address, notes
- Filter by job type (Plumbing, HVAC, Roofing, Electrical, Other)
- Filter by status (Active / Completed)
- Refresh button to reload latest jobs
- Tap any result → Job Detail

---

## Firebase Data Model

### `/jobs/{jobId}`
```
title          string    "Boiler Install – Unit 4B"
customer       string    "John Smith"
address        string    "12 High St, London"
jobType        string    "plumbing" | "hvac" | "roofing" | "electrical" | "other"
status         string    "active" | "completed"
notes          string    optional free text
mediaCount     number    auto-incremented on upload
createdBy      string    uid of creator
createdAt      Timestamp
updatedAt      Timestamp
```

### `/media/{mediaId}`
```
jobId          string    reference to parent job
type           string    "photo" | "voice"
url            string    Firebase Storage download URL
storagePath    string    path in Storage bucket (for deletion)
note           string    optional text description
duration       number    voice note length in seconds (null for photos)
capturedBy     string    uid of uploader
capturedAt     Timestamp
```

---

## Setup & Run

### 1. Install Dependencies
```bash
npm install
```

### 2. Create a Firebase Project
1. Go to [https://console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project
3. Enable **Authentication** → Sign-in method → Email/Password
4. Enable **Firestore Database** (start in test mode)
5. Enable **Storage** (start in test mode)
6. Go to Project Settings → Your apps → Add a Web app → copy the config

### 3. Add Firebase Config
Open `firebase.js` and replace the placeholder values:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123...",
};
```

### 4. Firestore Security Rules (Development)
In Firebase Console → Firestore → Rules:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### 5. Storage Security Rules (Development)
In Firebase Console → Storage → Rules:
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### 6. Start the App
```bash
npx expo start
```
Scan the QR code with the **Expo Go** app on your phone (iOS or Android).

---

## Key Implementation Notes

### Expo Go Compatibility
- Uses Firebase **JS SDK** (not react-native-firebase, which requires native build)
- Camera uses `CameraView` from `expo-camera` (SDK 50+ API)
- Audio uses `Audio.Recording` from `expo-av`
- File uploads use `fetch(uri).then(r => r.blob())` — the only way to upload local files to Firebase Storage in Expo Go

### Navigation Deep-Link
The camera FAB on Job Detail navigates to the Capture tab with the job pre-selected:
```js
navigation.getParent()?.navigate('CaptureTab', {
  screen: 'Capture',
  params: { jobId, jobTitle: job.title },
});
```

### Real-time Updates
Home screen uses `onSnapshot` for live job list updates. Media in Job Detail also uses `onSnapshot` so newly uploaded items appear instantly.

---

## Color Theme

| Name | Hex | Used For |
|------|-----|---------|
| Background | `#0A0F1E` | Screen backgrounds |
| Surface | `#141D35` | Headers, tab bar |
| Card | `#1A2540` | Cards, inputs |
| Primary (Orange) | `#F97316` | CTAs, FAB, active tab |
| Secondary (Blue) | `#3B82F6` | Plumbing badge, play button |
| Green | `#22C55E` | Completed status, voice success |
| Red | `#EF4444` | Delete, stop recording |
| Text | `#F1F5F9` | Primary text |
| Text Muted | `#64748B` | Labels, hints |

---

## Future Improvements

- [ ] Voice-to-text transcription (OpenAI Whisper or Google Speech-to-Text)
- [ ] PDF export of job evidence package
- [ ] Photo thumbnail grid view in Job Detail
- [ ] Push notifications when office adds a note to a job
- [ ] Offline support with Firestore persistence
- [ ] Role-based access (field worker vs office admin)
- [ ] Customer portal to view their job evidence
