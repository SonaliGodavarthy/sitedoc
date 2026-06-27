import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { COLORS, JOB_TYPES, JOB_TYPE_COLORS } from '../theme';

export default function NewJobScreen({ navigation }) {
  const [title, setTitle] = useState('');
  const [customer, setCustomer] = useState('');
  const [address, setAddress] = useState('');
  const [jobType, setJobType] = useState('plumbing');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    if (!title.trim()) {
      Alert.alert('Missing field', 'Please enter a job title.');
      return;
    }
    if (!customer.trim()) {
      Alert.alert('Missing field', 'Please enter a customer name.');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'jobs'), {
        title: title.trim(),
        customer: customer.trim(),
        address: address.trim(),
        jobType,
        notes: notes.trim(),
        status: 'active',
        mediaCount: 0,
        createdBy: auth.currentUser?.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      navigation.goBack();
    } catch (err) {
      Alert.alert('Error', 'Failed to save job. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Field label="Job Title *">
            <TextInput
              style={styles.input}
              placeholder="e.g. Boiler Installation – Unit 4B"
              placeholderTextColor={COLORS.textMuted}
              value={title}
              onChangeText={setTitle}
              returnKeyType="next"
            />
          </Field>

          <Field label="Customer Name *">
            <TextInput
              style={styles.input}
              placeholder="e.g. John Smith"
              placeholderTextColor={COLORS.textMuted}
              value={customer}
              onChangeText={setCustomer}
              returnKeyType="next"
            />
          </Field>

          <Field label="Site Address">
            <TextInput
              style={styles.input}
              placeholder="e.g. 12 High Street, London"
              placeholderTextColor={COLORS.textMuted}
              value={address}
              onChangeText={setAddress}
              returnKeyType="next"
            />
          </Field>

          <Field label="Job Type">
            <View style={styles.typeGrid}>
              {JOB_TYPES.map((t) => {
                const active = jobType === t.value;
                const color = JOB_TYPE_COLORS[t.value];
                return (
                  <TouchableOpacity
                    key={t.value}
                    style={[
                      styles.typeBtn,
                      active && { backgroundColor: color + '33', borderColor: color },
                    ]}
                    onPress={() => setJobType(t.value)}
                  >
                    <Ionicons
                      name={t.icon}
                      size={18}
                      color={active ? color : COLORS.textMuted}
                    />
                    <Text style={[styles.typeLabel, active && { color }]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Field>

          <Field label="Notes">
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Any additional details about this job..."
              placeholderTextColor={COLORS.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </Field>

          <TouchableOpacity
            style={[styles.saveBtn, loading && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.white} />
                <Text style={styles.saveBtnText}>Create Job</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, children }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 15,
  },
  textArea: {
    height: 90,
    paddingTop: 14,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  typeLabel: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    height: 54,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
