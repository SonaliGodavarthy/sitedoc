import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  doc,
  collection,
  query,
  where,
  onSnapshot,
  updateDoc,
  deleteDoc,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import { ref, deleteObject } from 'firebase/storage';
import { db, storage } from '../../firebase';
import MediaCard from '../components/MediaCard';
import StarRating from '../components/StarRating';
import { COLORS, JOB_TYPES, JOB_TYPE_COLORS } from '../theme';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import { getDocs, collection as col } from 'firebase/firestore';

export default function JobDetailScreen({ route, navigation }) {
  const { jobId } = route.params;
  const { userProfile } = useAuth();
  const role = userProfile?.role || 'manager';

  const [job, setJob] = useState(null);
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState([]);
  const [showAssign, setShowAssign] = useState(false);

  useEffect(() => {
    const jobUnsub = onSnapshot(doc(db, 'jobs', jobId), (snap) => {
      if (snap.exists()) {
        setJob({ id: snap.id, ...snap.data() });
        navigation.setOptions({ title: snap.data().title });
      }
    });

    // Query only this job's media, sort client-side to avoid composite index
    const mediaUnsub = onSnapshot(
      query(collection(db, 'media'), where('jobId', '==', jobId)),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.capturedAt?.seconds || 0) - (a.capturedAt?.seconds || 0));
        setMedia(items);
        setLoading(false);
      }
    );

    return () => {
      jobUnsub();
      mediaUnsub();
    };
  }, [jobId]);

  async function toggleStatus() {
    if (!job) return;
    const next = job.status === 'active' ? 'completed' : 'active';
    await updateDoc(doc(db, 'jobs', jobId), { status: next, updatedAt: serverTimestamp() });
  }

  async function handleRating(rating) {
    await updateDoc(doc(db, 'jobs', jobId), { rating, updatedAt: serverTimestamp() });
  }

  async function openAssignWorker() {
    try {
      const snap = await getDocs(query(col(db, 'users'), where('role', '==', 'worker')));
      setWorkers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch { setWorkers([]); }
    setShowAssign(true);
  }

  async function assignWorker(worker) {
    await updateDoc(doc(db, 'jobs', jobId), {
      assignedTo: worker.id,
      assignedToName: worker.name,
      updatedAt: serverTimestamp(),
    });
    setShowAssign(false);
  }

  async function unassignWorker() {
    await updateDoc(doc(db, 'jobs', jobId), {
      assignedTo: null,
      assignedToName: null,
      updatedAt: serverTimestamp(),
    });
  }

  async function deleteMedia(item) {
    try {
      // Delete from Storage
      try {
        const fileRef = ref(storage, item.storagePath);
        await deleteObject(fileRef);
      } catch {
        // File may already be deleted or path missing
      }
      // Delete Firestore doc
      await deleteDoc(doc(db, 'media', item.id));
      // Decrement job counter
      await updateDoc(doc(db, 'jobs', jobId), {
        mediaCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      Alert.alert('Error', 'Could not delete item.');
    }
  }

  async function handleShareJob() {
    if (!job) return;
    const lines = [
      `JOB REPORT — ${job.title}`,
      `Customer: ${job.customer}`,
      `Address: ${job.address || 'N/A'}`,
      `Type: ${JOB_TYPES.find((t) => t.value === job.jobType)?.label || job.jobType}`,
      `Status: ${job.status}`,
      `Created: ${job.createdAt ? format(job.createdAt.toDate(), 'dd MMM yyyy') : 'N/A'}`,
      `Media items: ${job.mediaCount || 0}`,
      '',
      'Photos and voice notes captured via SiteDoc.',
    ];
    const text = lines.join('\n');
    if (Platform.OS === 'web') {
      try {
        await navigator.clipboard.writeText(text);
        Alert.alert('Copied', 'Job report copied to clipboard.');
      } catch {
        Alert.alert('Job Report', text);
      }
    } else {
      await Share.share({ message: text });
    }
  }

  if (!job) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const typeColor = JOB_TYPE_COLORS[job.jobType] || COLORS.textMuted;
  const typeLabel = JOB_TYPES.find((t) => t.value === job.jobType)?.label || 'Other';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <FlatList
        data={media}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <MediaCard item={item} onDelete={deleteMedia} />}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            {/* Job Info Card */}
            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                {/* Type badge — static for manager/worker, tappable for customer */}
                <View style={[styles.badge, { backgroundColor: typeColor + '22' }]}>
                  <Text style={[styles.badgeText, { color: typeColor }]}>{typeLabel}</Text>
                </View>
                {/* Status — only manager/worker can toggle */}
                {role !== 'customer' ? (
                  <TouchableOpacity
                    style={[styles.statusBadge, job.status === 'completed' ? styles.statusDone : styles.statusActive]}
                    onPress={toggleStatus}
                  >
                    <Text style={styles.statusText}>{job.status === 'completed' ? 'Completed' : 'Active'}</Text>
                    <Ionicons name={job.status === 'completed' ? 'checkmark-circle' : 'time'} size={13} color={job.status === 'completed' ? COLORS.green : COLORS.secondary} />
                  </TouchableOpacity>
                ) : (
                  <View style={[styles.statusBadge, job.status === 'completed' ? styles.statusDone : styles.statusActive]}>
                    <Text style={styles.statusText}>{job.status === 'completed' ? 'Completed' : 'Active'}</Text>
                    <Ionicons name={job.status === 'completed' ? 'checkmark-circle' : 'time'} size={13} color={job.status === 'completed' ? COLORS.green : COLORS.secondary} />
                  </View>
                )}
              </View>

              {/* Customer: tag the job type */}
              {role === 'customer' && (
                <View style={styles.tagSection}>
                  <Text style={styles.tagLabel}>Tag Job Type</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.tagRow}>
                      {JOB_TYPES.map((t) => {
                        const active = job.jobType === t.value;
                        const c = JOB_TYPE_COLORS[t.value] || COLORS.textMuted;
                        return (
                          <TouchableOpacity
                            key={t.value}
                            style={[styles.typePill, active && { backgroundColor: c + '33', borderColor: c }]}
                            onPress={() => updateDoc(doc(db, 'jobs', jobId), { jobType: t.value, updatedAt: serverTimestamp() })}
                          >
                            <Ionicons name={t.icon} size={13} color={active ? c : COLORS.textMuted} />
                            <Text style={[styles.typePillText, active && { color: c, fontWeight: '700' }]}>{t.label}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>
              )}

              <Text style={styles.customer}>{job.customer}</Text>
              {job.address ? (
                <View style={styles.row}>
                  <Ionicons name="location-outline" size={14} color={COLORS.textMuted} />
                  <Text style={styles.address}>{job.address}</Text>
                </View>
              ) : null}
              {job.notes ? <Text style={styles.notes}>{job.notes}</Text> : null}

              <View style={styles.stats}>
                <View style={styles.stat}>
                  <Ionicons name="images-outline" size={18} color={COLORS.secondary} />
                  <Text style={styles.statNum}>{job.mediaCount || 0}</Text>
                  <Text style={styles.statLabel}>Items</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
                  <Text style={styles.statNum}>
                    {media.filter((m) => m.type === 'photo').length}
                  </Text>
                  <Text style={styles.statLabel}>Photos</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Ionicons name="mic-outline" size={18} color={COLORS.green} />
                  <Text style={styles.statNum}>
                    {media.filter((m) => m.type === 'voice').length}
                  </Text>
                  <Text style={styles.statLabel}>Voice</Text>
                </View>
              </View>

              {/* Assigned Worker (manager view) */}
              {role === 'manager' && (
                <View style={styles.assignSection}>
                  <Text style={styles.ratingLabel}>Assigned Worker</Text>
                  {job.assignedToName ? (
                    <View style={styles.assignedRow}>
                      <View style={styles.assignedAvatar}>
                        <Text style={styles.assignedAvatarText}>{job.assignedToName[0]}</Text>
                      </View>
                      <Text style={styles.assignedName}>{job.assignedToName}</Text>
                      <TouchableOpacity onPress={unassignWorker} style={styles.unassignBtn}>
                        <Ionicons name="close-circle" size={18} color={COLORS.red} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity style={styles.assignBtn} onPress={openAssignWorker}>
                      <Ionicons name="person-add-outline" size={16} color={COLORS.secondary} />
                      <Text style={styles.assignBtnText}>Assign a Worker</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Worker: who assigned this */}
              {role === 'worker' && job.assignedToName && (
                <View style={styles.assignSection}>
                  <Text style={styles.ratingLabel}>Assigned To</Text>
                  <View style={styles.assignedRow}>
                    <View style={styles.assignedAvatar}>
                      <Text style={styles.assignedAvatarText}>{job.assignedToName[0]}</Text>
                    </View>
                    <Text style={styles.assignedName}>{job.assignedToName}</Text>
                    <View style={[styles.rolePill, { backgroundColor: COLORS.secondary + '22' }]}>
                      <Text style={[styles.rolePillText, { color: COLORS.secondary }]}>You</Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Rating — customer and manager can rate */}
              {(role === 'customer' || role === 'manager') && (
                <View style={styles.ratingSection}>
                  <Text style={styles.ratingLabel}>Customer Rating</Text>
                  <StarRating
                    value={job.rating || 0}
                    onChange={role === 'customer' || role === 'manager' ? handleRating : undefined}
                    readonly={role === 'worker'}
                    size={30}
                  />
                  <Text style={styles.ratingHint}>
                    {job.rating > 0 ? 'Tap same star to clear' : 'Tap a star to rate this job'}
                  </Text>
                </View>
              )}

              {/* Rating read-only for worker */}
              {role === 'worker' && job.rating > 0 && (
                <View style={styles.ratingSection}>
                  <Text style={styles.ratingLabel}>Customer Rating</Text>
                  <StarRating value={job.rating || 0} readonly size={26} />
                </View>
              )}

              {/* Manager actions */}
              {role === 'manager' && (
                <View style={styles.actions}>
                  <TouchableOpacity style={styles.actionBtn} onPress={handleShareJob}>
                    <Ionicons name="share-outline" size={18} color={COLORS.secondary} />
                    <Text style={[styles.actionText, { color: COLORS.secondary }]}>Share Report</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <Text style={styles.sectionTitle}>Media ({media.length})</Text>

            {loading && (
              <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: 20 }} />
            )}
            {!loading && media.length === 0 && (
              <View style={styles.emptyMedia}>
                <Ionicons name="images-outline" size={40} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>No media yet. Tap Capture to add photos or voice notes.</Text>
              </View>
            )}
          </View>
        }
      />

      {/* Assign Worker Modal */}
      {showAssign && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Assign Worker</Text>
              <TouchableOpacity onPress={() => setShowAssign(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            {workers.length === 0 ? (
              <Text style={styles.modalEmpty}>No workers registered yet.</Text>
            ) : (
              workers.map((w) => (
                <TouchableOpacity key={w.id} style={styles.workerItem} onPress={() => assignWorker(w)}>
                  <View style={styles.workerAvatar}>
                    <Text style={styles.workerAvatarText}>{w.name?.[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.workerName}>{w.name}</Text>
                    <Text style={styles.workerEmail}>{w.email}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      )}

      {/* Capture FAB — manager and worker only; customers use their Upload tab */}
      {role !== 'customer' && <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          try {
            navigation.getParent()?.navigate('CaptureTab', {
              screen: 'Capture',
              params: { jobId, jobTitle: job.title },
            });
          } catch {
            navigation.navigate('Capture', { jobId, jobTitle: job.title });
          }
        }}
        activeOpacity={0.85}
      >
        <Ionicons name="camera" size={24} color={COLORS.white} />
      </TouchableOpacity>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  list: {
    padding: 16,
    paddingBottom: 100,
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusActive: {
    backgroundColor: COLORS.secondary + '22',
  },
  statusDone: {
    backgroundColor: COLORS.green + '22',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  customer: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  address: {
    fontSize: 13,
    color: COLORS.textMuted,
    flex: 1,
  },
  notes: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 8,
    lineHeight: 18,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statNum: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.cardBorder,
  },
  tagSection: {
    marginTop: 14, paddingTop: 14,
    borderTopWidth: 1, borderTopColor: COLORS.cardBorder, gap: 10,
  },
  tagLabel: {
    fontSize: 12, fontWeight: '700', color: COLORS.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  tagRow: { flexDirection: 'row', gap: 8, paddingBottom: 4 },
  typePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.card, borderWidth: 1.5, borderColor: COLORS.cardBorder,
  },
  typePillText: { fontSize: 13, color: COLORS.textMuted, fontWeight: '600' },
  assignSection: {
    marginTop: 16, paddingTop: 16,
    borderTopWidth: 1, borderTopColor: COLORS.cardBorder, gap: 10,
  },
  assignBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.secondary + '18', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: COLORS.secondary + '44',
  },
  assignBtnText: { color: COLORS.secondary, fontWeight: '600', fontSize: 14 },
  assignedRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  assignedAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: COLORS.primary + '33', justifyContent: 'center', alignItems: 'center',
  },
  assignedAvatarText: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  assignedName: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.text },
  unassignBtn: { padding: 4 },
  rolePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  rolePillText: { fontSize: 11, fontWeight: '700' },
  ratingSection: {
    marginTop: 16, paddingTop: 16,
    borderTopWidth: 1, borderTopColor: COLORS.cardBorder, gap: 8,
  },
  ratingLabel: {
    fontSize: 12, fontWeight: '700', color: COLORS.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  ratingHint: { fontSize: 11, color: COLORS.textMuted },
  modalOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end', zIndex: 100,
  },
  modalCard: {
    backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 40,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  modalEmpty: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', paddingVertical: 20 },
  workerItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder,
  },
  workerAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.secondary + '33', justifyContent: 'center', alignItems: 'center',
  },
  workerAvatarText: { fontSize: 18, fontWeight: '800', color: COLORS.secondary },
  workerName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  workerEmail: { fontSize: 12, color: COLORS.textMuted },
  actions: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    gap: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.secondary + '18',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  emptyMedia: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 10,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 30,
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
});
