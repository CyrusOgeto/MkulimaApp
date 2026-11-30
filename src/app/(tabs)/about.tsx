import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, endpoints } from '../../api/client';

interface PillarItem {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}

interface ImpactStat {
  id: string;
  value: string;
  label: string;
}

interface JourneyStep {
  step: number;
  title: string;
  body: string;
}

interface AudienceItem {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}

interface TimelineItem {
  id: string;
  year: string;
  title: string;
  body: string;
}

const PILLARS: PillarItem[] = [
  {
    id: 'research',
    icon: 'flask-outline',
    title: 'Research-backed content',
    body:
      'Every lesson is authored by KALRO researchers and reviewed by ' +
      'county extension specialists. No recycled advice - the same ' +
      'science that guides national policy.',
  },
  {
    id: 'last-mile',
    icon: 'wifi-outline',
    title: 'Built for the last mile',
    body:
      'Courses work offline on any phone. A full module is about 15 MB, ' +
      'lessons sync automatically when the learner reconnects, and ' +
      'everything is available in English and Kiswahili.',
  },
  {
    id: 'badges',
    icon: 'ribbon-outline',
    title: 'Skills you can prove',
    body:
      'Each completed course earns a verifiable KALRO digital badge. ' +
      'Cooperative buyers, county programs and development partners can ' +
      'check it in seconds with a QR code.',
  },
];

const IMPACT: ImpactStat[] = [
  { id: 'trainees', value: '1M+', label: 'Targeted trainees' },
  { id: 'modules', value: '101+', label: 'Free modules' },
  { id: 'counties', value: '47', label: 'Counties reach' },
  { id: 'badges-rate', value: '99.9%', label: 'Badges awards upon completion' },
  { id: 'field-days', value: '100K+', label: 'Field-day attendances target' },
  { id: 'languages', value: '8', label: 'Languages in target' },
];

const JOURNEY: JourneyStep[] = [
  {
    step: 1,
    title: 'Register free',
    body: 'Sign up with a phone number. Email is optional. No fee, ever.',
  },
  {
    step: 2,
    title: 'Choose a course or pathway',
    body: 'Pick a single short course or a full learning pathway.',
  },
  {
    step: 3,
    title: 'Learn online or offline',
    body:
      'Download lessons to your phone and study anywhere. Attend field ' +
      'days and demos when they run in your county.',
  },
  {
    step: 4,
    title: 'Earn your badge',
    body:
      'Pass the final assessment and receive a verifiable KALRO badge ' +
      'with a QR code.',
  },
];

const AUDIENCE: AudienceItem[] = [
  {
    id: 'smallholders',
    icon: 'leaf-outline',
    title: 'Smallholder farmers',
    body:
      'Practical training for the crops and livestock you already keep. ' +
      '80% of our learners are smallholders.',
  },
  {
    id: 'cooperatives',
    icon: 'people-outline',
    title: 'Farmer groups & cooperatives',
    body: 'Bulk enrolment and shared dashboards for FPOs, CIGs and cooperatives.',
  },
  {
    id: 'extension',
    icon: 'clipboard-outline',
    title: 'Extension officers',
    body: 'Offline attendance tools and a growing library of trainable materials.',
  },
  {
    id: 'agripreneurs',
    icon: 'briefcase-outline',
    title: 'Agripreneurs',
    body: 'Business planning, market linkages and finance for those scaling up.',
  },
  {
    id: 'trainers',
    icon: 'easel-outline',
    title: 'Lead farmers & trainers',
    body: 'ToT programs that multiply the reach of every KALRO innovation.',
  },
  {
    id: 'students',
    icon: 'school-outline',
    title: 'Students & researchers',
    body: 'Reference content from KALRO’s national research programs.',
  },
];

const TIMELINE: TimelineItem[] = [
  {
    id: '2024-pilot',
    year: '2024',
    title: 'First pilot in Nakuru',
    body: 'KALRO Mkulima begins as a pilot as KALRO KilimoBora.',
  },
  {
    id: '2025-rollout',
    year: '2025',
    title: 'National rollout',
    body: 'The platform reaches all 47 counties and expands to 5 value chains.',
  },
  {
    id: '2026-mobile',
    year: '2026',
    title: 'Offline-first mobile app',
    body:
      'Android and iOS apps launched. Over 101 modules developed ' +
      'in the first six months.',
  },
  {
    id: '2026-badges',
    year: '2026',
    title: 'Verifiable digital badges',
    body:
      'KALRO badges gain recognition in county extension programs and ' +
      'buyer networks.',
  },
];

export default function AboutScreen() {
  const apiOrigin = String(
    (api as any)?.baseUrl ||
      (api as any)?.origin ||
      endpoints?.courses?.list ||
      ''
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleOpenLink = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* TOP BAR */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={handleBack}
          activeOpacity={0.75}
        >
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.topHeaderText}>
          <Text style={styles.topTitle} numberOfLines={1}>
            About KALRO Mkulima
          </Text>
          <Text style={styles.topSubtitle} numberOfLines={1}>
            Home / About{apiOrigin ? ` · ${apiOrigin}` : ''}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* KALRO Banner */}
        <TouchableOpacity
          style={styles.gamePassBanner}
          activeOpacity={0.85}
          onPress={() => router.push('/')}
        >
          <View style={styles.gamePassHeader}>
            <Ionicons name="bulb" size={24} color="#fff" />
            <Text style={styles.gamePassTitle}>Ready to grow with KALRO?</Text>
          </View>
          <Text style={styles.gamePassSubtitle}>
            Join over thousands of trainees
          </Text>
        </TouchableOpacity>

        {/* HERO */}
        <View style={styles.block}>
          <View style={styles.pillRow}>
            <View style={[styles.pill, styles.pillAccent]}>
              <Ionicons name="leaf-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>About KALRO Mkulima</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>
            Training for increased agricultural productivity.
          </Text>

          <Text style={styles.bodyText}>
            KALRO Mkulima is the official eLearning platform of the Kenya
            Agricultural &amp; Livestock Research Organization. We turn decades of
            national research into free, practical training that any farmer,
            extension officer or agripreneur can use - online or offline.
          </Text>

          <View style={styles.pillRow}>
            <TouchableOpacity
              style={[styles.pill, styles.pillAccent]}
              onPress={() => router.push('/')}
              activeOpacity={0.75}
            >
              <Ionicons name="book-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>Browse courses</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.pill}
              onPress={() => router.push('/')}
              activeOpacity={0.75}
            >
              <Ionicons name="person-add-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>Create free account</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.mutedText}>
            Since 2022, over a quarter of a million Kenyans have learned on
            KALRO Mkulima.
          </Text>
        </View>

        {/* PILLARS */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>What makes KALRO Mkulima different</Text>
          <Text style={styles.mutedText}>
            Three principles guide every course we publish.
          </Text>

          {PILLARS.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name={p.icon} size={16} color="#fff" />
                <Text style={styles.cardTitle}>{p.title}</Text>
              </View>
              <Text style={styles.bodyText}>{p.body}</Text>
            </View>
          ))}
        </View>

        {/* IMPACT */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Platform impact</Text>
          <View style={styles.pillRow}>
            {IMPACT.map((s) => (
              <View key={s.id} style={styles.statPill}>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* HOW IT WORKS */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>How KALRO Mkulima works</Text>
          <Text style={styles.mutedText}>
            Four steps from registering to your first KALRO badge.
          </Text>

          {JOURNEY.map((s) => (
            <View key={s.step} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{s.step}</Text>
                </View>
                <Text style={styles.cardTitle}>{s.title}</Text>
              </View>
              <Text style={styles.bodyText}>{s.body}</Text>
            </View>
          ))}
        </View>

        {/* AUDIENCE */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Who uses the platform</Text>
          <Text style={styles.mutedText}>
            From a single farmer with a phone to a national cooperative network.
          </Text>

          {AUDIENCE.map((a) => (
            <View key={a.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name={a.icon} size={16} color="#fff" />
                <Text style={styles.cardTitle}>{a.title}</Text>
              </View>
              <Text style={styles.bodyText}>{a.body}</Text>
            </View>
          ))}
        </View>

        {/* TIMELINE */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Where we came from</Text>
          <Text style={styles.mutedText}>
            A short history of the platform, from pilot to national rollout.
          </Text>

          {TIMELINE.map((t) => (
            <View key={t.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.yearBadge}>
                  <Text style={styles.yearBadgeText}>{t.year}</Text>
                </View>
                <Text style={styles.cardTitle}>{t.title}</Text>
              </View>
              <Text style={styles.bodyText}>{t.body}</Text>
            </View>
          ))}
        </View>

        {/* CTA + CONTACT */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Ready to learn with KALRO?</Text>
          <Text style={styles.bodyText}>
            Join over Kenyans building skills for increased agricultural
            productivity. Free, always.
          </Text>

          <View style={styles.pillRow}>
            <TouchableOpacity
              style={[styles.pill, styles.pillAccent]}
              onPress={() => router.push('/')}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>Create free account</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.pill}
              onPress={() => router.push('/')}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>Explore courses</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.pillRow}>
            <TouchableOpacity
              style={styles.pill}
              onPress={() => handleOpenLink('tel:0800721741')}
              activeOpacity={0.75}
            >
              <Ionicons name="call-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>0800 721 741 · Mon–Fri 8am–6pm</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.pill}
              onPress={() => handleOpenLink('mailto:info@kalro.org')}
              activeOpacity={0.75}
            >
              <Ionicons name="mail-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>info@kalro.org</Text>
            </TouchableOpacity>

            <View style={styles.pill}>
              <Ionicons name="location-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>
                KALRO Headquarters · Kaptagat Road, Loresho, Nairobi
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? 10 : 4,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: '#181818',
  },
  backBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topHeaderText: {
    flex: 1,
  },
  topTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },
  topSubtitle: {
    color: '#9e9e9e',
    fontSize: 12,
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
    gap: 24,
  },
  gamePassBanner: {
    backgroundColor: '#1a2639',
    borderRadius: 12,
    padding: 16,
    overflow: 'hidden',
  },
  gamePassHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  gamePassTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  gamePassSubtitle: {
    color: '#a0a0a0',
    fontSize: 14,
  },
  block: {
    gap: 10,
  },
  blockTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 28,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 7,
    maxWidth: '100%',
  },
  pillAccent: {
    backgroundColor: '#107C10',
    borderColor: '#107C10',
  },
  pillText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  statPill: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: '46%',
    flexGrow: 1,
  },
  statValue: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    color: '#9e9e9e',
    fontSize: 12,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 10,
    padding: 14,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#107C10',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  yearBadge: {
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  yearBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  bodyText: {
    color: '#c7c7c7',
    fontSize: 14,
    lineHeight: 22,
  },
  mutedText: {
    color: '#9e9e9e',
    fontSize: 13,
    lineHeight: 19,
  },
});