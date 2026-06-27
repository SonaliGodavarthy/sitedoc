import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  ActivityIndicator, Alert, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, orderBy, onSnapshot, addDoc, Timestamp, where } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '../../firebase';
import { useAuth } from '../context/AuthContext';
import JobCard from '../components/JobCard';
import { COLORS } from '../theme';

const SAMPLE_JOBS = [
  { title: 'Boiler Installation – Unit 4B', customer: 'John Smith', address: '42 Maple Street, Manchester, M1 2AB', jobType: 'plumbing', status: 'completed', notes: 'New Vaillant combi boiler installed.', mediaCount: 4, rating: 5, daysAgo: 2 },
  { title: 'HVAC Annual Service', customer: 'Sarah Johnson', address: '18 Oak Avenue, Birmingham, B3 7PQ', jobType: 'hvac', status: 'active', notes: 'Full system service, filter replaced.', mediaCount: 2, rating: 0, daysAgo: 5 },
  { title: 'Emergency Roof Repair', customer: 'Michael Brown', address: '7 Cedar Lane, Leeds, LS1 4DA', jobType: 'roofing', status: 'completed', notes: 'Storm damage. 12 tiles replaced.', mediaCount: 6, rating: 4, daysAgo: 10 },
  { title: 'Consumer Unit Upgrade', customer: 'Emma Wilson', address: '33 Birch Road, Sheffield, S1 2GH', jobType: 'electrical', status: 'completed', notes: '16-way Hager board installed.', mediaCount: 5, rating: 5, daysAgo: 14 },
  { title: 'Bathroom Plumbing – Full Refit', customer: 'David Chen', address: '9 Elmwood Close, Bristol, BS1 5NP', jobType: 'plumbing', status: 'active', notes: 'En-suite refit.', mediaCount: 3, rating: 0, daysAgo: 1 },
  { title: 'Air Conditioning Installation', customer: 'Lisa Taylor', address: '55 Pine Street, Liverpool, L1 8EF', jobType: 'hvac', status: 'active', notes: 'Daikin split unit.', mediaCount: 3, rating: 0, daysAgo: 7 },
  { title: 'Solar Panel Roof Mounts', customer: 'Robert Davies', address: '21 Willow Way, Nottingham, NG1 3KL', jobType: 'roofing', status: 'active', notes: '14-panel array mounts.', mediaCount: 7, rating: 3, daysAgo: 3 },
  { title: 'EV Charger Installation', customer: 'Priya Patel', address: '64 Ash Grove, London, E1 6WT', jobType: 'electrical', status: 'completed', notes: 'Pod Point 7kW charger.', mediaCount: 2, rating: 5, daysAgo: 20 },
];

export default function HomeScreen({ navigation }) {
  const { user, userProfile } = useAuth();
  const role = userProfile?.role || 'manager';

  const [allJobs, setAllJobs] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let q;
    if (role === 'worker') {
      q = query(collection(db, 'jobs'), where('assignedTo', '==', user.uid), orderBy('createdAt', 'desc'));
    } else if (role === 'customer') {
      q = query(collection(db, 'jobs'), where('customerId', '==', user.uid), orderBy('createdAt', 'desc'));
    } else {
      q = query(collection(db, 'jobs'), orderBy('createdAt', 'desc'));
    }

    const unsub = onSnapshot(q, async (snap) => {
      if (snap.empty && role === 'manager') {
        await seedSampleData();
        return;
      }
      const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setAllJobs(all);
      setJobs(filter === 'all' ? all : all.filter((j) => j.status === filter));
      setLoading(false);
    }, () => setLoading(false));

    return unsub;
  }, [filter, role]);

  useEffect(() => {
    setJobs(filter === 'all' ? allJobs : allJobs.filter((j) => j.status === filter));
  }, [filter, allJobs]);

  async function seedSampleData() {
    try {
      const uid = auth.currentUser?.uid;
      for (const job of SAMPLE_JOBS) {
        const date = new Date();
        date.setDate(date.getDate() - job.daysAgo);
        await addDoc(collection(db, 'jobs'), {
          ...job,
          rating: job.rating || 0,
          assignedTo: null,
          assignedToName: null,
          customerId: null,
          createdBy: uid,
          createdAt: Timestamp.fromDate(date),
          updatedAt: Timestamp.fromDate(date),
        });
      }
    } catch {
      setLoading(false);
    }
  }

  function handleSignOut() {
    const doSignOut = () => signOut(auth);
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to sign out?')) doSignOut();
    } else {
      Alert.alert('Sign Out', 'Are you sure?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: doSignOut },
      ]);
    }
  }

  const roleLabel = { manager: 'Manager', worker: 'Worker', customer: 'Customer' }[role];
  const roleBadgeColor = { manager: COLORS.primary, worker: COLORS.secondary, customer: COLORS.green }[role];

  const screenTitle = role === 'worker' ? 'My Assigned Jobs' : role === 'customer' ? 'My Jobs' : 'All Jobs';
  const emptyMessage = role === 'worker'
    ? 'No jobs assigned to you yet. Check back after your manager assigns work.'
    : role === 'customer'
    ? 'No jobs linked to your account yet. Contact your service provider.'
    : null;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.greeting}>{user?.displayName?.split(' ')[0] || 'Hello'}</Text>
            <View style={[styles.rolePill, { backgroundColor: roleBadgeColor + '22' }]}>
              <Text style={[styles.rolePillText, { color: roleBadgeColor }]}>{roleLabel}</Text>
            </View>
          </View>
          <Text style={styles.subtitle}>{allJobs.length} job{allJobs.length !== 1 ? 's' : ''} · {screenTitle}</Text>
        </View>
        <TouchableOpacity onPress={handleSignOut} style={styles.signOutBtn}>
          <Ionicons name="log-out-outline" size={16} color={COLORS.textMuted} />
          <Text style={styles.signOutText}>Log out</Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      <View style={styles.filters}>
        {['all', 'active', 'completed'].map((f) => (
          <TouchableOpacity key={f} style={[styles.filterBtn, filter === f && styles.filterBtnActive]} onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : jobs.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="briefcase-outline" size={56} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No jobs {filter !== 'all' ? `(${filter})` : 'yet'}</Text>
          {emptyMessage && <Text style={styles.emptyText}>{emptyMessage}</Text>}
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <JobCard
              job={item}
              onPress={() => navigation.navigate('JobDetail', { jobId: item.id, jobTitle: item.title })}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB — only manager can create jobs */}
      {role === 'manager' && (
        <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('NewJob')} activeOpacity={0.85}>
          <Ionicons name="add" size={28} color={COLORS.white} />
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  rolePill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  rolePillText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  signOutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10,
    backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  signOutText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  filters: { flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginVertical: 12 },
  filterBtn: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.cardBorder },
  filterBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  filterTextActive: { color: COLORS.white },
  list: { paddingHorizontal: 16, paddingBottom: 100 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, padding: 30 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textSecondary },
  emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', lineHeight: 20 },
  fab: {
    position: 'absolute', right: 20, bottom: 24, width: 58, height: 58,
    borderRadius: 29, backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 8, elevation: 6,
  },
});
