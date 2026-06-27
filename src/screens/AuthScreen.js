import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  updateProfile, GoogleAuthProvider, signInWithPopup, signInWithCredential,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { COLORS } from '../theme';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

// To enable Google sign-in on mobile (Expo Go):
// 1. Go to Firebase Console > Authentication > Sign-in method > Google > Web SDK configuration
// 2. Copy the Web Client ID and paste below
const GOOGLE_WEB_CLIENT_ID = null; // e.g. '123456789-abc.apps.googleusercontent.com'

const ROLES = [
  { value: 'customer', label: 'Customer',  icon: 'person',         color: COLORS.green,     desc: 'View your jobs & rate work' },
  { value: 'worker',   label: 'Worker',    icon: 'construct',      color: COLORS.secondary, desc: 'View assigned jobs & capture evidence' },
  { value: 'manager',  label: 'Manager',   icon: 'briefcase',      color: COLORS.primary,   desc: 'Manage all jobs, workers & customers' },
];

export default function AuthScreen() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('worker');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Lazy-load expo-auth-session on native only (not needed on web)
  const [googleRequest, setGoogleRequest] = useState(null);
  useEffect(() => {
    if (Platform.OS !== 'web' && GOOGLE_WEB_CLIENT_ID) {
      const { useAuthRequest } = require('expo-auth-session/providers/google');
      // Note: hooks can't be called conditionally, so we handle native via promptAsync
    }
  }, []);

  async function handleSubmit() {
    if (!email.trim() || !password.trim()) {
      showAlert('Missing fields', 'Please enter your email and password.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      showAlert('Missing name', 'Please enter your name.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(user, { displayName: name.trim() });
        await setDoc(doc(db, 'users', user.uid), {
          name: name.trim(),
          email: email.trim(),
          role,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      const messages = {
        'auth/user-not-found': 'No account found with this email.',
        'auth/wrong-password': 'Incorrect password.',
        'auth/email-already-in-use': 'An account with this email already exists.',
        'auth/weak-password': 'Password must be at least 6 characters.',
        'auth/invalid-email': 'Please enter a valid email address.',
        'auth/invalid-credential': 'Invalid email or password.',
      };
      showAlert('Error', messages[err.code] || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (Platform.OS === 'web') {
      setGoogleLoading(true);
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithPopup(auth, provider);
        // onAuthStateChanged in App.js handles the rest
      } catch (err) {
        setGoogleLoading(false);
        if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return;
        console.error('Google auth error:', err.code, err.message, err?.customData);
        showAlert('Google Sign-In Failed', err.message || err.code);
      }
    } else if (GOOGLE_WEB_CLIENT_ID) {
      // Native Expo Go path — requires web client ID configured above
      setGoogleLoading(true);
      try {
        const { makeRedirectUri } = require('expo-auth-session');
        const discovery = {
          authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
          tokenEndpoint: 'https://oauth2.googleapis.com/token',
        };
        const redirectUri = makeRedirectUri({ useProxy: true });
        const result = await WebBrowser.openAuthSessionAsync(
          `https://accounts.google.com/o/oauth2/v2/auth?client_id=${GOOGLE_WEB_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=id_token&scope=openid%20email%20profile&nonce=nonce`,
          redirectUri,
        );
        if (result.type === 'success' && result.url) {
          const idToken = new URL(result.url).hash.match(/id_token=([^&]+)/)?.[1];
          if (idToken) {
            const credential = GoogleAuthProvider.credential(idToken);
            await signInWithCredential(auth, credential);
          }
        }
      } catch (err) {
        showAlert('Google Sign-In Failed', err.message);
      } finally {
        setGoogleLoading(false);
      }
    } else {
      showAlert(
        'Google Sign-In',
        'Google sign-in is fully supported on the web version. On mobile, please use email & password for now.'
      );
    }
  }

  function showAlert(title, msg) {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Logo */}
          <View style={styles.header}>
            <View style={styles.logoCircle}>
              <Ionicons name="camera" size={36} color={COLORS.primary} />
            </View>
            <Text style={styles.appName}>SiteDoc</Text>
            <Text style={styles.tagline}>Construction Photo Evidence</Text>
          </View>

          <View style={styles.card}>
            {/* Tabs */}
            <View style={styles.tabs}>
              {['login', 'register'].map((m) => (
                <TouchableOpacity key={m} style={[styles.tab, mode === m && styles.tabActive]} onPress={() => setMode(m)}>
                  <Text style={[styles.tabText, mode === m && styles.tabTextActive]}>
                    {m === 'login' ? 'Sign In' : 'Register'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Name field (register only) */}
            {mode === 'register' && (
              <View style={styles.inputWrapper}>
                <Ionicons name="person-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
                <TextInput style={styles.input} placeholder="Full Name" placeholderTextColor={COLORS.textMuted}
                  value={name} onChangeText={setName} autoCapitalize="words" />
              </View>
            )}

            {/* Email */}
            <View style={styles.inputWrapper}>
              <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput style={styles.input} placeholder="Email Address" placeholderTextColor={COLORS.textMuted}
                value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            </View>

            {/* Password */}
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Password" placeholderTextColor={COLORS.textMuted}
                value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Role picker (register only) */}
            {mode === 'register' && (
              <View style={styles.roleSection}>
                <Text style={styles.roleTitle}>I am a...</Text>
                <View style={styles.roleGrid}>
                  {ROLES.map((r) => {
                    const active = role === r.value;
                    return (
                      <TouchableOpacity
                        key={r.value}
                        style={[styles.roleCard, active && { borderColor: r.color, backgroundColor: r.color + '12' }]}
                        onPress={() => setRole(r.value)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.roleIconBox, { backgroundColor: r.color + '22' }]}>
                          <Ionicons name={r.icon} size={20} color={active ? r.color : COLORS.textMuted} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.roleLabel, active && { color: r.color }]}>{r.label}</Text>
                          <Text style={styles.roleDesc}>{r.desc}</Text>
                        </View>
                        <View style={[styles.radioOuter, active && { borderColor: r.color }]}>
                          {active && <View style={[styles.radioInner, { backgroundColor: r.color }]} />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Submit */}
            <TouchableOpacity style={[styles.submitBtn, loading && styles.submitBtnDisabled]} onPress={handleSubmit} disabled={loading}>
              {loading ? <ActivityIndicator color={COLORS.white} /> : (
                <Text style={styles.submitBtnText}>{mode === 'login' ? 'Sign In' : 'Create Account'}</Text>
              )}
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or continue with</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Google Sign-In */}
            <TouchableOpacity
              style={[styles.googleBtn, googleLoading && { opacity: 0.7 }]}
              onPress={handleGoogleSignIn}
              disabled={googleLoading}
              activeOpacity={0.8}
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color="#4285F4" />
              ) : (
                <Text style={styles.googleG}>G</Text>
              )}
              <Text style={styles.googleBtnText}>Continue with Google</Text>
            </TouchableOpacity>

            {/* Google note for registration */}
            {mode === 'register' && (
              <Text style={styles.googleNote}>
                Signing in with Google? You'll pick your role on the next screen.
              </Text>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  header: { alignItems: 'center', marginBottom: 32 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: COLORS.card, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: COLORS.primary, marginBottom: 16,
  },
  appName: { fontSize: 32, fontWeight: '800', color: COLORS.text, letterSpacing: 1 },
  tagline: { fontSize: 14, color: COLORS.textMuted, marginTop: 4 },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: COLORS.cardBorder },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.background, borderRadius: 12, padding: 4, marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { color: COLORS.textMuted, fontWeight: '600', fontSize: 14 },
  tabTextActive: { color: COLORS.white },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.card, borderRadius: 12, borderWidth: 1,
    borderColor: COLORS.cardBorder, paddingHorizontal: 14, marginBottom: 14, height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15 },
  eyeBtn: { padding: 4 },
  roleSection: { marginBottom: 16 },
  roleTitle: {
    fontSize: 13, fontWeight: '700', color: COLORS.textSecondary,
    marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  roleGrid: { gap: 8 },
  roleCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.card, borderRadius: 14, borderWidth: 2,
    borderColor: COLORS.cardBorder, padding: 12,
  },
  roleIconBox: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  roleLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 2 },
  roleDesc: { fontSize: 11, color: COLORS.textMuted, lineHeight: 15 },
  radioOuter: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 2, borderColor: COLORS.cardBorder,
    justifyContent: 'center', alignItems: 'center',
  },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  submitBtn: {
    backgroundColor: COLORS.primary, borderRadius: 12, height: 52,
    justifyContent: 'center', alignItems: 'center', marginTop: 4,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20, gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.cardBorder },
  dividerText: { color: COLORS.textMuted, fontSize: 12 },
  googleBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: COLORS.white, borderRadius: 12, height: 52, marginTop: 14,
  },
  googleG: { fontSize: 20, fontWeight: '900', color: '#4285F4', lineHeight: 24 },
  googleBtnText: { fontSize: 15, fontWeight: '600', color: '#1F1F1F' },
  googleNote: {
    fontSize: 11, color: COLORS.textMuted, textAlign: 'center',
    marginTop: 10, lineHeight: 16,
  },
});
