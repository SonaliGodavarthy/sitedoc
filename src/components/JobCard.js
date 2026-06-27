import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { COLORS, JOB_TYPE_COLORS, JOB_TYPES } from '../theme';
import StarRating from './StarRating';

export default function JobCard({ job, onPress }) {
  const typeColor = JOB_TYPE_COLORS[job.jobType] || COLORS.textMuted;
  const typeLabel = JOB_TYPES.find((t) => t.value === job.jobType)?.label || 'Other';
  const typeIcon = JOB_TYPES.find((t) => t.value === job.jobType)?.icon || 'construct';

  const createdAt = job.createdAt?.toDate?.() || new Date();

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      <View style={[styles.typeBadge, { backgroundColor: typeColor + '22' }]}>
        <Ionicons name={typeIcon} size={16} color={typeColor} />
        <Text style={[styles.typeText, { color: typeColor }]}>{typeLabel}</Text>
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {job.title}
      </Text>
      <Text style={styles.customer} numberOfLines={1}>
        {job.customer}
      </Text>

      {job.address ? (
        <View style={styles.row}>
          <Ionicons name="location-outline" size={13} color={COLORS.textMuted} />
          <Text style={styles.address} numberOfLines={1}>
            {job.address}
          </Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.row}>
          <Ionicons name="images-outline" size={13} color={COLORS.textMuted} />
          <Text style={styles.meta}>{job.mediaCount || 0} items</Text>
        </View>
        <View style={[styles.statusBadge, job.status === 'completed' ? styles.statusDone : styles.statusActive]}>
          <Text style={styles.statusText}>{job.status === 'completed' ? 'Done' : 'Active'}</Text>
        </View>
        <Text style={styles.date}>{format(createdAt, 'dd MMM yy')}</Text>
      </View>

      {job.rating > 0 && (
        <View style={styles.ratingRow}>
          <StarRating value={job.rating} readonly size={14} />
          <Text style={styles.ratingLabel}>Customer rating</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
    gap: 5,
  },
  typeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },
  customer: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  address: {
    fontSize: 13,
    color: COLORS.textMuted,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 10,
  },
  meta: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  statusBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusActive: {
    backgroundColor: COLORS.secondary + '33',
  },
  statusDone: {
    backgroundColor: COLORS.green + '33',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  date: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginLeft: 'auto',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  ratingLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
