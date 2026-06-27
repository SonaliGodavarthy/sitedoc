import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme';

const WARRANTY_DATA = [
  {
    id: '1',
    title: 'Boiler – Vaillant ecoTEC Plus',
    customer: 'John Smith',
    address: '42 Maple Street, Manchester',
    issueDate: '12 Jan 2024',
    expiryDate: '12 Jan 2026',
    status: 'active',
    type: 'warranty',
    description: 'Parts & labour warranty on Vaillant combi boiler installation.',
    daysLeft: 200,
  },
  {
    id: '2',
    title: 'Roof Tiles – Storm Damage Repair',
    customer: 'Michael Brown',
    address: '7 Cedar Lane, Leeds',
    issueDate: '03 Mar 2023',
    expiryDate: '03 Mar 2024',
    status: 'expired',
    type: 'warranty',
    description: '12-month workmanship warranty on replaced tiles and flashing.',
    daysLeft: -90,
  },
  {
    id: '3',
    title: 'Electrical Installation Certificate',
    customer: 'Emma Wilson',
    address: '33 Birch Road, Sheffield',
    issueDate: '18 Jun 2024',
    expiryDate: '18 Jun 2029',
    status: 'active',
    type: 'compliance',
    description: 'NICEIC Part P certificate for consumer unit upgrade. Notified to local authority.',
    daysLeft: 1087,
  },
  {
    id: '4',
    title: 'Gas Safety Record – Annual Check',
    customer: 'Sarah Johnson',
    address: '18 Oak Avenue, Birmingham',
    issueDate: '05 Sep 2024',
    expiryDate: '05 Sep 2025',
    status: 'expiring',
    type: 'compliance',
    description: 'Annual landlord gas safety record (CP12). Engineer: GAS-48821.',
    daysLeft: 28,
  },
  {
    id: '5',
    title: 'EV Charger – OZEV Grant Compliance',
    customer: 'Priya Patel',
    address: '64 Ash Grove, London',
    issueDate: '22 Nov 2023',
    expiryDate: '22 Nov 2025',
    status: 'active',
    type: 'compliance',
    description: 'OZEV-approved installation. MCS certificate submitted. DNO G98 notification filed.',
    daysLeft: 149,
  },
  {
    id: '6',
    title: 'HVAC Refrigerant Handling – F-Gas',
    customer: 'Lisa Taylor',
    address: '55 Pine Street, Liverpool',
    issueDate: '10 Jul 2024',
    expiryDate: '10 Jul 2025',
    status: 'expiring',
    type: 'compliance',
    description: 'F-Gas regulation compliance record for Daikin split unit. Refrigerant: R-32.',
    daysLeft: 14,
  },
  {
    id: '7',
    title: 'Roof Solar Mounts – Structural Sign-off',
    customer: 'Robert Davies',
    address: '21 Willow Way, Nottingham',
    issueDate: '01 Apr 2024',
    expiryDate: '01 Apr 2034',
    status: 'active',
    type: 'warranty',
    description: '10-year structural warranty on mounting system. MCS certified installation.',
    daysLeft: 3562,
  },
  {
    id: '8',
    title: 'Bathroom Plumbing – Water Regs Notice',
    customer: 'David Chen',
    address: '9 Elmwood Close, Bristol',
    issueDate: '15 May 2024',
    expiryDate: 'N/A',
    status: 'pending',
    type: 'compliance',
    description: 'Water regulations notification pending submission to local water authority.',
    daysLeft: null,
  },
];

const STATUS_CONFIG = {
  active:   { label: 'Active',    color: COLORS.green,     icon: 'checkmark-circle' },
  expiring: { label: 'Expiring',  color: '#F97316',        icon: 'time' },
  expired:  { label: 'Expired',   color: COLORS.red,       icon: 'close-circle' },
  pending:  { label: 'Pending',   color: COLORS.secondary, icon: 'ellipsis-horizontal-circle' },
};

const TYPE_CONFIG = {
  warranty:   { label: 'Warranty',   color: '#8B5CF6', icon: 'shield-checkmark' },
  compliance: { label: 'Compliance', color: '#0EA5E9', icon: 'document-text' },
};

export default function WarrantyScreen() {
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const filtered = WARRANTY_DATA.filter((item) => {
    const matchStatus = filter === 'all' || item.status === filter;
    const matchType = typeFilter === 'all' || item.type === typeFilter;
    return matchStatus && matchType;
  });

  const counts = {
    active:   WARRANTY_DATA.filter((i) => i.status === 'active').length,
    expiring: WARRANTY_DATA.filter((i) => i.status === 'expiring').length,
    expired:  WARRANTY_DATA.filter((i) => i.status === 'expired').length,
    pending:  WARRANTY_DATA.filter((i) => i.status === 'pending').length,
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Summary strip */}
        <View style={styles.summaryRow}>
          {Object.entries(counts).map(([status, count]) => {
            const cfg = STATUS_CONFIG[status];
            return (
              <TouchableOpacity
                key={status}
                style={[styles.summaryCard, filter === status && { borderColor: cfg.color, borderWidth: 2 }]}
                onPress={() => setFilter(filter === status ? 'all' : status)}
                activeOpacity={0.8}
              >
                <Ionicons name={cfg.icon} size={20} color={cfg.color} />
                <Text style={[styles.summaryCount, { color: cfg.color }]}>{count}</Text>
                <Text style={styles.summaryLabel}>{cfg.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Type filter */}
        <View style={styles.typeRow}>
          {['all', 'warranty', 'compliance'].map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.typeBtn, typeFilter === t && styles.typeBtnActive]}
              onPress={() => setTypeFilter(t)}
            >
              {t !== 'all' && (
                <Ionicons
                  name={TYPE_CONFIG[t]?.icon}
                  size={13}
                  color={typeFilter === t ? COLORS.white : COLORS.textMuted}
                />
              )}
              <Text style={[styles.typeBtnText, typeFilter === t && styles.typeBtnTextActive]}>
                {t === 'all' ? 'All' : TYPE_CONFIG[t].label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Cards */}
        <View style={styles.list}>
          {filtered.map((item) => {
            const statusCfg = STATUS_CONFIG[item.status];
            const typeCfg = TYPE_CONFIG[item.type];
            return (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={[styles.typePill, { backgroundColor: typeCfg.color + '22' }]}>
                    <Ionicons name={typeCfg.icon} size={13} color={typeCfg.color} />
                    <Text style={[styles.typePillText, { color: typeCfg.color }]}>{typeCfg.label}</Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: statusCfg.color + '22' }]}>
                    <Ionicons name={statusCfg.icon} size={13} color={statusCfg.color} />
                    <Text style={[styles.statusPillText, { color: statusCfg.color }]}>{statusCfg.label}</Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardCustomer}>{item.customer}</Text>

                <View style={styles.cardRow}>
                  <Ionicons name="location-outline" size={13} color={COLORS.textMuted} />
                  <Text style={styles.cardMeta}>{item.address}</Text>
                </View>

                <Text style={styles.cardDesc}>{item.description}</Text>

                <View style={styles.cardFooter}>
                  <View style={styles.cardRow}>
                    <Ionicons name="calendar-outline" size={13} color={COLORS.textMuted} />
                    <Text style={styles.cardMeta}>Issued: {item.issueDate}</Text>
                  </View>
                  <View style={styles.cardRow}>
                    <Ionicons name="hourglass-outline" size={13} color={COLORS.textMuted} />
                    <Text style={styles.cardMeta}>
                      Expires: {item.expiryDate}
                      {item.daysLeft !== null && item.daysLeft > 0
                        ? `  (${item.daysLeft}d left)`
                        : item.daysLeft !== null && item.daysLeft < 0
                        ? `  (${Math.abs(item.daysLeft)}d ago)`
                        : ''}
                    </Text>
                  </View>
                </View>

                {item.status === 'expiring' && (
                  <View style={styles.alertBanner}>
                    <Ionicons name="warning-outline" size={14} color='#F97316' />
                    <Text style={styles.alertText}>Renewal due in {item.daysLeft} days</Text>
                  </View>
                )}
                {item.status === 'expired' && (
                  <View style={[styles.alertBanner, styles.alertBannerRed]}>
                    <Ionicons name="close-circle-outline" size={14} color={COLORS.red} />
                    <Text style={[styles.alertText, { color: COLORS.red }]}>Warranty expired — customer not covered</Text>
                  </View>
                )}
                {item.status === 'pending' && (
                  <View style={[styles.alertBanner, styles.alertBannerBlue]}>
                    <Ionicons name="information-circle-outline" size={14} color={COLORS.secondary} />
                    <Text style={[styles.alertText, { color: COLORS.secondary }]}>Action required — submission outstanding</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 8,
    marginBottom: 14,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  summaryCount: { fontSize: 20, fontWeight: '800' },
  summaryLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600' },

  typeRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  typeBtn: {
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
  typeBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  typeBtnText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  typeBtnTextActive: { color: COLORS.white },

  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 6,
  },
  cardHeader: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  typePill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
  },
  typePillText: { fontSize: 11, fontWeight: '700' },
  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
    marginLeft: 'auto',
  },
  statusPillText: { fontSize: 11, fontWeight: '700' },

  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  cardCustomer: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardMeta: { fontSize: 12, color: COLORS.textMuted, flex: 1 },
  cardDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18, marginTop: 2 },

  cardFooter: { gap: 4, marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.cardBorder },

  alertBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F9731622', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 7, marginTop: 4,
  },
  alertBannerRed: { backgroundColor: COLORS.red + '18' },
  alertBannerBlue: { backgroundColor: COLORS.secondary + '18' },
  alertText: { fontSize: 12, fontWeight: '600', color: '#F97316', flex: 1 },
});
