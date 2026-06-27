import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { COLORS } from '../theme';

const ROLES = [
  { value: 'customer', label: 'Customer',  icon: 'person',    color: COLORS.green,     desc: 'View your jobs, upload photos and rate completed work' },
  { value: 'worker',   label: 'Worker',    icon: 'construct', color: COLORS.secondary, desc: 'View assigned jobs and capture site evidence' },
  { value: 'manager',  label: 'Manager',   icon: 'briefcase', color: COLORS.primary,   desc: 'Create and manage all jobs, assign workers, view reports' },
];

export default function RolePickerScreen({ onRoleSet }) {
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    if (!selected) return;
    setLoading(true);
    const user = auth.currentUser;
    try {
      await setDoc(doc(db, 'users', user.uid), {
        name: user.displayName || user.email,
        email: user.email,
        role: selected,
        createdAt: serverTimestamp(),
      });
      onRoleSet({ uid: user.uid, name: user.displayName, email: user.email, role: selected });
    } catch {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Ionicons name="people" size={32} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>Welcome to SiteDoc</Text>
          <Text style={styles.subtitle}>You signed in with Google. What's your role?</Text>
        </View>

        <View style={styles.roles}>
          {ROLES.map((r) => {
            const active = selected === r.value;
            return (
              <TouchableOpacity
                key={r.value}
                style={[styles.roleCard, active && { borderColor: r.color, backgroundColor: r.color + '12' }]}
                onPress={() => setSelected(r.value)}
                activeOpacity={0.8}
              >
                <View style={[styles.roleIcon, { backgroundColor: r.color + '22' }]}>
                  <Ionicons name={r.icon} size={26} color={r.color} />
                </View>
                <View style={styles.roleText}>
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

        <TouchableOpacity
          style={[styles.confirmBtn, (!selected || loading) && styles.confirmBtnDisabled]}
          onPress={handleConfirm}
          disabled={!selected || loading}
        >
          {loading ? <ActivityIndicator color={COLORS.white} /> : (
            <>
              <Text style={styles.confirmBtnText}>Continue as {selected ? ROLES.find(r => r.value === selected)?.label : '...'}</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 36 },
  logoCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: COLORS.card, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: COLORS.primary, marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  subtitle: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },
  roles: { gap: 12, marginBottom: 32 },
  roleCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: COLORS.card, borderRadius: 16, padding: 16,
    borderWidth: 2, borderColor: COLORS.cardBorder,
  },
  roleIcon: { width: 52, height: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  roleText: { flex: 1 },
  roleLabel: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 3 },
  roleDesc: { fontSize: 12, color: COLORS.textMuted, lineHeight: 16 },
  radioOuter: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: COLORS.cardBorder,
    justifyContent: 'center', alignItems: 'center',
  },
  radioInner: { width: 12, height: 12, borderRadius: 6 },
  confirmBtn: {
    backgroundColor: COLORS.primary, borderRadius: 14, height: 54,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10,
    shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  confirmBtnDisabled: { opacity: 0.4 },
  confirmBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});
