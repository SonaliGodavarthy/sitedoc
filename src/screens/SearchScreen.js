import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { collection, query, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import JobCard from '../components/JobCard';
import { COLORS, JOB_TYPES } from '../theme';

export default function SearchScreen({ navigation }) {
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [allJobs, setAllJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    loadAllJobs();
  }, []);

  async function loadAllJobs() {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'jobs'), orderBy('createdAt', 'desc')));
      setAllJobs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
    }
  }

  const filtered = allJobs.filter((job) => {
    const term = searchText.toLowerCase().trim();
    const matchesText =
      !term ||
      job.title?.toLowerCase().includes(term) ||
      job.customer?.toLowerCase().includes(term) ||
      job.address?.toLowerCase().includes(term) ||
      job.notes?.toLowerCase().includes(term);

    const matchesType = typeFilter === 'all' || job.jobType === typeFilter;
    const matchesStatus = statusFilter === 'all' || job.status === statusFilter;

    return matchesText && matchesType && matchesStatus;
  });

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Search bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by customer, job title, address..."
          placeholderTextColor={COLORS.textMuted}
          value={searchText}
          onChangeText={setSearchText}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText('')}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Type filter */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Job Type</Text>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[{ label: 'All', value: 'all', icon: 'grid-outline' }, ...JOB_TYPES.map((t) => ({ ...t, icon: t.icon + '-outline' }))]}
          keyExtractor={(t) => t.value}
          renderItem={({ item }) => {
            const active = typeFilter === item.value;
            return (
              <TouchableOpacity
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setTypeFilter(item.value)}
              >
                <Ionicons
                  name={item.icon}
                  size={14}
                  color={active ? COLORS.white : COLORS.textMuted}
                />
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        />
      </View>

      {/* Status filter */}
      <View style={styles.statusRow}>
        {['all', 'active', 'completed'].map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.statusBtn, statusFilter === s && styles.statusBtnActive]}
            onPress={() => setStatusFilter(s)}
          >
            <Text style={[styles.statusText, statusFilter === s && styles.statusTextActive]}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity onPress={loadAllJobs} style={styles.refreshBtn}>
          <Ionicons name="refresh" size={16} color={COLORS.textMuted} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <JobCard
              job={item}
              onPress={() =>
                navigation.navigate('JobDetail', { jobId: item.id, jobTitle: item.title })
              }
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            allJobs.length > 0 ? (
              <Text style={styles.resultCount}>
                {filtered.length} result{filtered.length !== 1 ? 's' : ''}
              </Text>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="search-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>
                {allJobs.length === 0 ? 'No jobs yet' : 'No matches found'}
              </Text>
              <Text style={styles.emptyText}>
                {allJobs.length === 0
                  ? 'Tap "Load Demo Data" above to populate sample jobs.'
                  : 'Try different keywords or clear the filters.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    margin: 16,
    marginBottom: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
  },
  section: {
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: COLORS.white,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 8,
  },
  statusBtn: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  statusBtnActive: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.secondary,
  },
  statusText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  statusTextActive: {
    color: COLORS.secondary,
  },
  refreshBtn: {
    marginLeft: 'auto',
    padding: 6,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  resultCount: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginBottom: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    padding: 30,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
});
