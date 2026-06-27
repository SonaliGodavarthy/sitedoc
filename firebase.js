import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence, browserLocalPersistence, browserPopupRedirectResolver } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: 'AIzaSyAeX3YEd9yura8FTTyKQbXyldaXyq7yZxE',
  authDomain: 'tmp1-9829d.firebaseapp.com',
  projectId: 'tmp1-9829d',
  storageBucket: 'tmp1-9829d.firebasestorage.app',
  messagingSenderId: '48413034181',
  appId: '1:48413034181:web:a9983f214ee612ba6d52ac',
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: Platform.OS === 'web'
    ? browserLocalPersistence
    : getReactNativePersistence(AsyncStorage),
  popupRedirectResolver: Platform.OS === 'web'
    ? browserPopupRedirectResolver
    : undefined,
});

export const db = getFirestore(app);
export const storage = getStorage(app);
