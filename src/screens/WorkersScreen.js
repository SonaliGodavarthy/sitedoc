import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, where, getDocs, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { COLORS, JOB_TYPE_COLORS } from '../theme';

export default function WorkersScreen({ navigation }) {
  const [workers, setWorkers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('workers');

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setLoading(true);
    try {
      const [wSnap, cSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), where('role', '==', 'worker'))),
        getDocs(query(collection(db, 'users'), where('role', '==', 'customer'))),
      ]);
      const workerList = wSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const customerList = cSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      // Load assigned job count per worker
      const jobSnap = await getDocs(collection(db, 'jobs'));
      const jobs = jobSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const enrichedWorkers = workerList.map((w) => ({
        ...w,
        assignedCount: jobs.filter((j) => j.assignedTo === w.id).length,
        completedCount: jobs.filter((j) => j.assignedTo === w.id && j.status === 'completed').length,
      }));

      const enrichedCustomers = customerList.map((c) => ({
        ...c,
        jobCount: jobs.filter((j) => j.customerId === c.id).length,
      }));

      setWorkers(enrichedWorkers);
      setCustomers(enrichedCustomers);
    } catch {
      // Silent
    } finally {
      setLoading(false);
    }
  }

  const list = tab === 'workers' ? workers : customers;

  function renderItem({ item }) {
    const isWorker = tab === 'workers';
    return (
      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.name?.[0]?.toUpperCase() || '?'}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.email}>{item.email}</Text>
          {isWorker ? (
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Ionicons name="briefcase-outline" size={13} color={COLORS.secondary} />
                <Text style={styles.statText}>{item.assignedCount} assigned</Text>
              </View>
              <View style={styles.stat}>
                <Ionicons name="checkmark-circle-outline" size={13} color={COLORS.green} />
                <Text style={styles.statText}>{item.completedCount} done</Text>
              </View>
            </View>
          ) : (
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Ionicons name="construct-outline" size={13} color={COLORS.primary} />
                <Text style={styles.statText}>{item.jobCount} job{item.jobCount !== 1 ? 's' : ''}</Text>
              </View>
            </View>
          )}
        </View>
        <View style={[styles.roleBadge, isWorker ? styles.workerBadge : styles.customerBadge]}>
          <Text style={styles.roleBadgeText}>{isWorker ? 'Worker' : 'Customer'}</Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.tabRow}>
        {['workers', 'customers'].map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            onPress={() => setTab(t)}
          >
            <Ionicons
              name={t === 'workers' ? 'construct' : 'person'}
              size={15}
              color={tab === t ? COLORS.white : COLORS.textMuted}
            />
            <Text style={[styles.tabBtnText, tab === t && styles.tabBtnTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)} ({t === 'workers' ? workers.length : customers.length})
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : list.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name={tab === 'workers' ? 'construct-outline' : 'person-outline'} size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No {tab} yet</Text>
          <Text style={styles.emptyText}>
            {tab === 'workers'
              ? 'Workers will appear here once they register with the Worker role.'
              : 'Customers will appear here once they register with the Customer role.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onRefresh={loadUsers}
          refreshing={loading}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  tabRow: { flexDirection: 'row', padding: 16, gap: 10 },
  tabBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 12,
    backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  tabBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabBtnText: { color: COLORS.textMuted, fontWeight: '600', fontSize: 13 },
  tabBtnTextActive: { color: COLORS.white },
  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: COLORS.card, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: COLORS.primary + '33',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 2 },
  email: { fontSize: 12, color: COLORS.textMuted, marginBottom: 6 },
  statsRow: { flexDirection: 'row', gap: 12 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { fontSize: 12, color: COLORS.textMuted },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  workerBadge: { backgroundColor: COLORS.secondary + '22' },
  customerBadge: { backgroundColor: COLORS.green + '22' },
  roleBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, padding: 30 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textSecondary },
  emptyText: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', lineHeight: 20 },
});
