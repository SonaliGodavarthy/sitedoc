# SiteDoc — Construction Site Photo Evidence App

A React Native (Expo Go) + Firebase app for documenting construction site work through photos, voice notes, and job tracking. Built with role-based access control for managers, workers, and customers.

---

## Features

- **Photo & voice evidence capture** — take photos on-site or upload from gallery; record voice notes
- **Job management** — create, track, and filter jobs by status (Active / Completed)
- **Role-based access** — three distinct user roles with separate views and permissions
- **Customer ratings** — star ratings on completed jobs
- **Job type tagging** — tag jobs as Plumbing, HVAC, Roofing, Electrical, or Other
- **Worker assignment** — managers assign workers to specific jobs
- **Warranty & compliance tracking** — dedicated tab for warranty records and compliance alerts
- **Team directory** — manager view of all workers and customers with job stats
- **Google Sign-In** — alongside email/password authentication
- **Web support** — fully functional in Chrome (iPhone 14 mode for presentation)

---

## Roles

| Role | Access |
|------|--------|
| **Manager** | Full access — create jobs, assign workers, view all jobs, share reports, manage team |
| **Worker** | View only assigned jobs, capture photos and voice notes as evidence |
| **Customer** | View their own jobs, upload photos, tag job type, rate completed work |

Each role gets a different tab bar and colour accent (orange = Manager, blue = Worker, green = Customer).

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React Native (Expo SDK 51) |
| Runtime | Expo Go (no native build required) |
| Backend | Firebase (Firestore, Storage, Auth) |
| Firebase SDK | Firebase JS SDK v10 (web-compatible) |
| Navigation | React Navigation v6 (Stack + Bottom Tabs) |
| Auth | Firebase Auth — email/password + Google Sign-In |

---

## Project Structure

```
├── App.js                  # Root — auth guard, role-based tab navigator
├── firebase.js             # Firebase init with platform-aware auth persistence
├── index.js                # Web entry point (registerRootComponent)
├── app.json                # Expo config — permissions, scheme, plugins
└── src/
    ├── context/
    │   └── AuthContext.js          # Auth context + useAuth hook
    ├── screens/
    │   ├── AuthScreen.js           # Login / Register / Google Sign-In
    │   ├── RolePickerScreen.js     # Role selection for new Google users
    │   ├── HomeScreen.js           # Job list (filtered by role)
    │   ├── JobDetailScreen.js      # Job detail, media, assign worker, rating
    │   ├── CaptureScreen.js        # Photo / gallery / voice capture + upload
    │   ├── SearchScreen.js         # Full-text job search
    │   ├── WarrantyScreen.js       # Warranty & compliance records
    │   └── WorkersScreen.js        # Manager: team directory
    ├── components/
    │   ├── JobCard.js              # Job list card with type, status, rating
    │   ├── MediaCard.js            # Photo / voice note card in job detail
    │   └── StarRating.js           # Interactive 5-star rating component
    └── theme.js                    # Colors, job types, type color map
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- Expo CLI — `npm install -g expo-cli`
- Expo Go app (for mobile) or Chrome (for web)

### Install

```bash
git clone <repo-url>
cd construction-site-photos
npm install
```

### Firebase Setup

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable **Authentication** → Sign-in methods: Email/Password and Google
3. Create a **Firestore** database
4. Create a **Storage** bucket
5. Copy your Firebase config into `firebase.js`

**Firestore rules** (Authentication required for all reads/writes):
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

**Storage rules:**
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

6. Add `localhost` to Firebase Console → Authentication → Settings → Authorized domains

### Run

```bash
# Web (Chrome)
npx expo start --web

# Mobile (scan QR with Expo Go)
npx expo start
```

---

## Data Model

### `/users/{uid}`
```js
{
  name: string,
  email: string,
  role: 'manager' | 'worker' | 'customer',
  createdAt: Timestamp
}
```

### `/jobs/{jobId}`
```js
{
  title: string,
  customer: string,
  address: string,
  jobType: 'plumbing' | 'hvac' | 'roofing' | 'electrical' | 'other',
  status: 'active' | 'completed',
  notes: string,
  rating: number,           // 0–5
  mediaCount: number,
  assignedTo: uid | null,   // worker uid
  assignedToName: string | null,
  customerId: uid | null,
  createdBy: uid,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### `/media/{mediaId}`
```js
{
  jobId: string,
  type: 'photo' | 'voice',
  url: string,              // Firebase Storage download URL
  storagePath: string,
  note: string,
  duration: number | null,  // voice notes only (seconds)
  capturedBy: uid,
  capturedAt: Timestamp
}
```

---

## Web Limitations

Running in Expo Go / browser means native modules are restricted:

| Feature | Web | Mobile |
|---------|-----|--------|
| Photo upload (gallery) | ✅ | ✅ |
| Camera capture | ❌ | ✅ |
| Voice recording | ❌ | ✅ |
| Google Sign-In | ✅ | Requires client ID config |
