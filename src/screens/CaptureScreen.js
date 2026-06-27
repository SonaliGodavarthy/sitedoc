import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const isWeb = Platform.OS === 'web';

// Lazy-load native-only modules so web doesn't crash on import
let CameraView, useCameraPermissions, Audio, ImagePicker;
if (!isWeb) {
  ({ CameraView, useCameraPermissions } = require('expo-camera'));
  ({ Audio } = require('expo-av'));
  ImagePicker = require('expo-image-picker');
}
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { addDoc, collection, updateDoc, doc, increment, serverTimestamp, getDocs, query, orderBy } from 'firebase/firestore';
import { storage, db, auth } from '../../firebase';
import { COLORS, JOB_TYPES, JOB_TYPE_COLORS } from '../theme';

const MODES = ['camera', 'gallery', 'voice'];

export default function CaptureScreen({ route }) {
  const presetJobId = route?.params?.jobId || null;
  const presetJobTitle = route?.params?.jobTitle || null;

  // Step: 'select-mode' | 'camera' | 'preview' | 'job-form' | 'uploading' | 'success'
  const [step, setStep] = useState('select-mode');
  const [capturedUri, setCapturedUri] = useState(null);
  const [capturedFile, setCapturedFile] = useState(null); // web: actual File object
  const [captureType, setCaptureType] = useState(null); // 'photo' | 'voice'
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [note, setNote] = useState('');
  const [selectedJobId, setSelectedJobId] = useState(presetJobId);
  const [selectedJobTitle, setSelectedJobTitle] = useState(presetJobTitle);
  const [jobs, setJobs] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Camera — web doesn't support these hooks so we stub them
  const nativeCameraHook = !isWeb ? useCameraPermissions() : [{ granted: false }, async () => ({ granted: false })];
  const [cameraPermission, requestCameraPermission] = nativeCameraHook;
  const [facing, setFacing] = useState('back');
  const cameraRef = useRef(null);

  // Audio
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordTimer, setRecordTimer] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    loadJobs();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Refresh preset when navigating to this screen from a job
  useEffect(() => {
    if (route?.params?.jobId) {
      setSelectedJobId(route.params.jobId);
      setSelectedJobTitle(route.params.jobTitle);
    }
  }, [route?.params?.jobId]);

  async function loadJobs() {
    try {
      const snap = await getDocs(query(collection(db, 'jobs'), orderBy('createdAt', 'desc')));
      setJobs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch {
      // Jobs will just be empty
    }
  }

  // ── Camera ──────────────────────────────────────────────────
  async function openCamera() {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        Alert.alert('Permission needed', 'Camera permission is required to take photos.');
        return;
      }
    }
    setStep('camera');
  }

  async function takePicture() {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      setCapturedUri(photo.uri);
      setCaptureType('photo');
      setStep('job-form');
    } catch {
      Alert.alert('Error', 'Failed to take photo.');
    }
  }

  // ── Gallery ──────────────────────────────────────────────────
  async function openGallery() {
    if (isWeb) {
      // Web: use a hidden file input
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const uri = URL.createObjectURL(file);
        setCapturedUri(uri);
        setCapturedFile(file); // keep real File object for direct upload
        setCaptureType('photo');
        setStep('job-form');
      };
      input.click();
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Photo library permission is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.length > 0) {
      setCapturedUri(result.assets[0].uri);
      setCaptureType('photo');
      setStep('job-form');
    }
  }

  // ── Voice Recording ──────────────────────────────────────────
  async function startRecording() {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Microphone permission is required.');
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(rec);
      setIsRecording(true);
      setRecordTimer(0);
      timerRef.current = setInterval(() => setRecordTimer((t) => t + 1), 1000);
    } catch {
      Alert.alert('Error', 'Could not start recording.');
    }
  }

  async function stopRecording() {
    if (!recording) return;
    clearInterval(timerRef.current);
    setIsRecording(false);
    try {
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recording.getURI();
      setRecording(null);
      setVoiceDuration(recordTimer);
      setCapturedUri(uri);
      setCaptureType('voice');
      setStep('job-form');
    } catch {
      Alert.alert('Error', 'Could not stop recording.');
    }
  }

  function openVoice() {
    setStep('voice');
  }

  // ── Upload ───────────────────────────────────────────────────
  async function handleUpload() {
    if (!capturedUri) return;
    if (!selectedJobId) {
      Alert.alert('No job selected', 'Please select a job first.');
      return;
    }

    setStep('uploading');
    setUploadProgress(0);

    try {
      const ext = captureType === 'photo' ? 'jpg' : 'm4a';
      const fileName = `${captureType}_${Date.now()}.${ext}`;
      const storagePath = `jobs/${selectedJobId}/${fileName}`;
      const fileRef = ref(storage, storagePath);

      // On web use the File object directly; on native fetch blob from local URI
      let blob;
      if (isWeb && capturedFile) {
        blob = capturedFile;
      } else {
        const response = await fetch(capturedUri);
        blob = await response.blob();
      }

      // Upload with progress
      await new Promise((resolve, reject) => {
        const task = uploadBytesResumable(fileRef, blob);
        task.on(
          'state_changed',
          (snap) => setUploadProgress(snap.bytesTransferred / snap.totalBytes),
          reject,
          resolve
        );
      });

      const downloadURL = await getDownloadURL(fileRef);

      // Save media doc
      await addDoc(collection(db, 'media'), {
        jobId: selectedJobId,
        type: captureType,
        url: downloadURL,
        storagePath,
        note: note.trim(),
        duration: captureType === 'voice' ? voiceDuration : null,
        capturedBy: auth.currentUser?.uid,
        capturedAt: serverTimestamp(),
      });

      // Increment job media count
      await updateDoc(doc(db, 'jobs', selectedJobId), {
        mediaCount: increment(1),
        updatedAt: serverTimestamp(),
      });

      setStep('success');
    } catch (err) {
      console.error('Upload error:', err?.code, err?.message, err);
      const msg = err?.message || err?.code || 'Unknown error';
      if (Platform.OS === 'web') {
        window.alert(`Upload failed\n\n${msg}`);
      } else {
        Alert.alert('Upload failed', msg);
      }
      setStep('job-form');
    }
  }

  function resetCapture() {
    setCapturedUri(null);
    setCapturedFile(null);
    setCaptureType(null);
    setNote('');
    setUploadProgress(0);
    setRecordTimer(0);
    setStep('select-mode');
    if (!presetJobId) {
      setSelectedJobId(null);
      setSelectedJobTitle(null);
    }
  }

  // ── Renders ──────────────────────────────────────────────────

  if (step === 'camera') {
    return (
      <View style={styles.fullscreen}>
        <CameraView style={StyleSheet.absoluteFill} facing={facing} ref={cameraRef} />
        <View style={styles.cameraControls}>
          <TouchableOpacity style={styles.cameraBack} onPress={() => setStep('select-mode')}>
            <Ionicons name="arrow-back" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.captureBtn} onPress={takePicture}>
            <View style={styles.captureBtnInner} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.flipBtn}
            onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
          >
            <Ionicons name="camera-reverse-outline" size={26} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (step === 'voice') {
    const mins = String(Math.floor(recordTimer / 60)).padStart(2, '0');
    const secs = String(recordTimer % 60).padStart(2, '0');

    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity style={styles.backRow} onPress={() => setStep('select-mode')}>
          <Ionicons name="arrow-back" size={20} color={COLORS.textMuted} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.voiceCenter}>
          <View style={[styles.pulseCircle, isRecording && styles.pulseCircleActive]}>
            <Ionicons
              name="mic"
              size={52}
              color={isRecording ? COLORS.white : COLORS.textMuted}
            />
          </View>
          <Text style={styles.timerText}>{mins}:{secs}</Text>
          <Text style={styles.voiceHint}>
            {isRecording ? 'Recording… tap to stop' : 'Tap the mic to start recording'}
          </Text>

          <TouchableOpacity
            style={[styles.recordBtn, isRecording && styles.recordBtnStop]}
            onPress={isRecording ? stopRecording : startRecording}
          >
            <Text style={styles.recordBtnText}>{isRecording ? 'Stop' : 'Record'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (step === 'job-form') {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">
            <TouchableOpacity style={styles.backRow} onPress={resetCapture}>
              <Ionicons name="arrow-back" size={20} color={COLORS.textMuted} />
              <Text style={styles.backText}>Recapture</Text>
            </TouchableOpacity>

            {/* Preview */}
            <View style={styles.previewCard}>
              {captureType === 'photo' ? (
                <View style={styles.photoPreviewHolder}>
                  <Ionicons name="image" size={40} color={COLORS.secondary} />
                  <Text style={styles.previewLabel}>Photo captured</Text>
                </View>
              ) : (
                <View style={styles.photoPreviewHolder}>
                  <Ionicons name="mic" size={40} color={COLORS.green} />
                  <Text style={styles.previewLabel}>Voice note — {voiceDuration}s</Text>
                </View>
              )}
            </View>

            {/* Job selector */}
            <Text style={styles.formLabel}>Assign to Job</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.jobPicker}>
              {jobs.map((j) => {
                const active = selectedJobId === j.id;
                const color = JOB_TYPE_COLORS[j.jobType] || COLORS.textMuted;
                return (
                  <TouchableOpacity
                    key={j.id}
                    style={[styles.jobChip, active && { backgroundColor: color + '33', borderColor: color }]}
                    onPress={() => { setSelectedJobId(j.id); setSelectedJobTitle(j.title); }}
                  >
                    <Text style={[styles.jobChipText, active && { color }]} numberOfLines={1}>
                      {j.title}
                    </Text>
                    <Text style={styles.jobChipSub} numberOfLines={1}>{j.customer}</Text>
                  </TouchableOpacity>
                );
              })}
              {jobs.length === 0 && (
                <Text style={styles.noJobsText}>No jobs yet. Create one first.</Text>
              )}
            </ScrollView>

            {/* Note */}
            <Text style={styles.formLabel}>Note (optional)</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="Describe what was captured..."
              placeholderTextColor={COLORS.textMuted}
              value={note}
              onChangeText={setNote}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[styles.uploadBtn, !selectedJobId && styles.uploadBtnDisabled]}
              onPress={handleUpload}
              disabled={!selectedJobId}
            >
              <Ionicons name="cloud-upload-outline" size={20} color={COLORS.white} />
              <Text style={styles.uploadBtnText}>Upload to Job</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (step === 'uploading') {
    const pct = Math.round(uploadProgress * 100);
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.uploadingText}>Uploading… {pct}%</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>
      </View>
    );
  }

  if (step === 'success') {
    return (
      <View style={styles.center}>
        <View style={styles.successCircle}>
          <Ionicons name="checkmark" size={52} color={COLORS.white} />
        </View>
        <Text style={styles.successTitle}>Saved!</Text>
        <Text style={styles.successSub}>
          {captureType === 'photo' ? 'Photo' : 'Voice note'} added to{' '}
          <Text style={{ color: COLORS.primary }}>{selectedJobTitle}</Text>
        </Text>
        <TouchableOpacity style={styles.doneBtn} onPress={resetCapture}>
          <Text style={styles.doneBtnText}>Capture Another</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Default: select-mode
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.modePage}>
        {presetJobId && (
          <View style={styles.presetJobBanner}>
            <Ionicons name="briefcase-outline" size={16} color={COLORS.primary} />
            <Text style={styles.presetJobText} numberOfLines={1}>
              Adding to: {presetJobTitle}
            </Text>
          </View>
        )}

        <Text style={styles.modeTitle}>What do you want to capture?</Text>

        {isWeb ? (
          // Web: only gallery upload works; camera & mic require native
          <>
            <TouchableOpacity style={styles.modeCard} onPress={openGallery} activeOpacity={0.8}>
              <View style={[styles.modeIcon, { backgroundColor: COLORS.secondary + '22' }]}>
                <Ionicons name="images" size={32} color={COLORS.secondary} />
              </View>
              <View style={styles.modeInfo}>
                <Text style={styles.modeName}>Upload Photo</Text>
                <Text style={styles.modeDesc}>Select a photo from your computer</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>

            <View style={[styles.modeCard, { opacity: 0.4 }]}>
              <View style={[styles.modeIcon, { backgroundColor: COLORS.primary + '22' }]}>
                <Ionicons name="camera" size={32} color={COLORS.primary} />
              </View>
              <View style={styles.modeInfo}>
                <Text style={styles.modeName}>Take a Photo</Text>
                <Text style={styles.modeDesc}>Available on the mobile app (Expo Go)</Text>
              </View>
              <Ionicons name="ban" size={18} color={COLORS.textMuted} />
            </View>

            <View style={[styles.modeCard, { opacity: 0.4 }]}>
              <View style={[styles.modeIcon, { backgroundColor: COLORS.green + '22' }]}>
                <Ionicons name="mic" size={32} color={COLORS.green} />
              </View>
              <View style={styles.modeInfo}>
                <Text style={styles.modeName}>Voice Note</Text>
                <Text style={styles.modeDesc}>Available on the mobile app (Expo Go)</Text>
              </View>
              <Ionicons name="ban" size={18} color={COLORS.textMuted} />
            </View>
          </>
        ) : (
          <>
            <TouchableOpacity style={styles.modeCard} onPress={openCamera} activeOpacity={0.8}>
              <View style={[styles.modeIcon, { backgroundColor: COLORS.primary + '22' }]}>
                <Ionicons name="camera" size={32} color={COLORS.primary} />
              </View>
              <View style={styles.modeInfo}>
                <Text style={styles.modeName}>Take a Photo</Text>
                <Text style={styles.modeDesc}>Use your camera to capture site evidence</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.modeCard} onPress={openGallery} activeOpacity={0.8}>
              <View style={[styles.modeIcon, { backgroundColor: COLORS.secondary + '22' }]}>
                <Ionicons name="images" size={32} color={COLORS.secondary} />
              </View>
              <View style={styles.modeInfo}>
                <Text style={styles.modeName}>From Gallery</Text>
                <Text style={styles.modeDesc}>Select an existing photo from your library</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.modeCard} onPress={openVoice} activeOpacity={0.8}>
              <View style={[styles.modeIcon, { backgroundColor: COLORS.green + '22' }]}>
                <Ionicons name="mic" size={32} color={COLORS.green} />
              </View>
              <View style={styles.modeInfo}>
                <Text style={styles.modeName}>Voice Note</Text>
                <Text style={styles.modeDesc}>Record an audio description of the work</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  fullscreen: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background, padding: 24, gap: 14 },

  // Camera
  cameraControls: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 30,
  },
  cameraBack: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  captureBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureBtnInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.white,
  },
  flipBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },

  // Voice
  voiceCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  pulseCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: COLORS.card,
    borderWidth: 3,
    borderColor: COLORS.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulseCircleActive: { borderColor: COLORS.red, backgroundColor: COLORS.red + '22' },
  timerText: { fontSize: 42, fontWeight: '300', color: COLORS.text, letterSpacing: 2 },
  voiceHint: { color: COLORS.textMuted, fontSize: 14 },
  recordBtn: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 30,
    marginTop: 10,
  },
  recordBtnStop: { backgroundColor: COLORS.red },
  recordBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },

  // Back row
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 16 },
  backText: { color: COLORS.textMuted, fontSize: 14 },

  // Form
  formScroll: { padding: 16, paddingBottom: 40 },
  previewCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 20,
    overflow: 'hidden',
  },
  photoPreviewHolder: {
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  previewLabel: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  formLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  jobPicker: { marginBottom: 20 },
  jobChip: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 10,
    maxWidth: 160,
  },
  jobChipText: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 13 },
  jobChipSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  noJobsText: { color: COLORS.textMuted, fontSize: 13, paddingTop: 10 },
  noteInput: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
    height: 90,
    marginBottom: 20,
  },
  uploadBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    height: 54,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  uploadBtnDisabled: { opacity: 0.4 },
  uploadBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },

  // Uploading
  uploadingText: { color: COLORS.textSecondary, fontSize: 16, fontWeight: '600' },
  progressBar: { width: '80%', height: 6, backgroundColor: COLORS.card, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 3 },

  // Success
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.green,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successTitle: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  successSub: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center' },
  doneBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
  doneBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },

  // Mode select
  modePage: { flex: 1, padding: 20, paddingTop: 12, gap: 14 },
  presetJobBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary + '18',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 4,
  },
  presetJobText: { color: COLORS.primary, fontSize: 13, fontWeight: '600', flex: 1 },
  modeTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 14,
  },
  modeIcon: { width: 62, height: 62, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  modeInfo: { flex: 1 },
  modeName: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 3 },
  modeDesc: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
});
