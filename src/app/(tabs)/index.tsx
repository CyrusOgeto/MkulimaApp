import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Course, fetchCourses } from '../../../Data/coursedata';
import { API_ORIGIN, api, endpoints } from '../../api/client';

interface ProgressRecord {
  course_slug?: string;
  slug?: string;
  course_title?: string;
  completed_count?: number;
  total_count?: number;
  percent?: number;
}

interface PathwayItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  course_count: number;
  total_hours: number;
  order: number;
}

function normalizeImageUrl(rawImage: any): string {
  if (typeof rawImage !== 'string' || !rawImage.trim()) return '';
  const trimmed = rawImage.trim();
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('/')) return `${API_ORIGIN}${trimmed}`;
  return trimmed;
}

function toCourseItem(item: any, idx: number): Course {
  const slug = String(item.slug ?? item.id ?? idx);
  return {
    ...item,
    id: item.id ?? slug,
    slug,
    title: String(item.title || item.name || 'Untitled Course'),
    image: normalizeImageUrl(item.image || item.thumbnail || item.cover_image),
    level_label: String(item.level_label || item.level || 'Learn More'),
  };
}

function extractCourseList(payload: any): Course[] {
  const raw = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.results)
    ? payload.results
    : Array.isArray(payload?.courses)
    ? payload.courses
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  return raw
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any, idx: number) => toCourseItem(item, idx));
}

function toPathwayItem(item: any, idx: number): PathwayItem {
  const slug = String(item.slug ?? item.id ?? idx);
  return {
    id: String(item.id ?? slug),
    slug,
    title: String(item.title || item.name || 'Untitled Pathway'),
    summary: String(item.summary || ''),
    course_count: Number(item.course_count ?? 0),
    total_hours: Number(item.total_hours ?? 0),
    order: Number(item.order ?? idx),
  };
}

function extractPathwayList(payload: any): PathwayItem[] {
  const raw = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.results)
    ? payload.results
    : Array.isArray(payload?.pathways)
    ? payload.pathways
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  return raw
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any, idx: number) => toPathwayItem(item, idx));
}

function mergePathways(
  existing: PathwayItem[],
  incoming: PathwayItem[]
): PathwayItem[] {
  const map = new Map<string, PathwayItem>();
  for (const p of existing) {
    map.set(String(p.slug || p.id).toLowerCase(), p);
  }
  for (const p of incoming) {
    map.set(String(p.slug || p.id).toLowerCase(), p);
  }
  return Array.from(map.values()).sort((a, b) => a.order - b.order);
}

function resolveNextEndpoint(nextUrl: any): string | null {
  if (typeof nextUrl !== 'string' || !nextUrl.trim()) return null;
  const trimmed = nextUrl.trim();
  if (trimmed.startsWith(API_ORIGIN)) {
    return trimmed.slice(API_ORIGIN.length) || '/';
  }
  try {
    const parsed = new URL(trimmed);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return trimmed.startsWith('/') ? trimmed : null;
  }
}

function mergeCourses(existing: Course[], incoming: Course[]): Course[] {
  const map = new Map<string, Course>();
  for (const c of existing) {
    const key = String(c.slug || c.id || c.title).toLowerCase();
    map.set(key, c);
  }
  for (const c of incoming) {
    const key = String(c.slug || c.id || c.title).toLowerCase();
    const prev = map.get(key);
    map.set(key, prev ? { ...prev, ...c, image: c.image || prev.image || '' } : c);
  }
  return Array.from(map.values());
}

function extractProgressRecords(payload: any): ProgressRecord[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.progress)) return payload.progress;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function extractBadgeCount(payload: any): number {
  if (Array.isArray(payload)) return payload.length;
  if (typeof payload?.count === 'number') return payload.count;
  const list = Array.isArray(payload?.results)
    ? payload.results
    : Array.isArray(payload?.badges)
    ? payload.badges
    : Array.isArray(payload?.data)
    ? payload.data
    : null;
  return list ? list.length : 0;
}

function isInProgressRecord(rec: ProgressRecord): boolean {
  const pct = typeof rec.percent === 'number' ? rec.percent : null;
  const completed =
    typeof rec.completed_count === 'number' ? rec.completed_count : null;
  const total = typeof rec.total_count === 'number' ? rec.total_count : null;

  if (pct !== null) {
    return pct > 0 && pct < 100;
  }
  if (completed !== null && total !== null && total > 0) {
    return completed > 0 && completed < total;
  }
  if (completed !== null) {
    return completed > 0;
  }
  return false;
}

function matchesSearchQuery(course: any, q: string): boolean {
  if (!q) return true;
  const fields = [
    course?.title,
    course?.name,
    course?.slug,
    course?.summary,
    course?.description,
    course?.subject,
    course?.subject_label,
    course?.level,
    course?.level_label,
    course?.category,
    course?.alt,
    ...(Array.isArray(course?.value_chains) ? course.value_chains : []),
  ];
  return fields.some((val) => String(val || '').toLowerCase().includes(q));
}

function matchesPathwayQuery(pathway: PathwayItem, q: string): boolean {
  if (!q) return true;
  return [pathway.title, pathway.slug, pathway.summary].some((val) =>
    String(val || '').toLowerCase().includes(q)
  );
}

export default function HomeScreen() {
  const [initialTen, setInitialTen] = useState<Course[]>([]);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [pathways, setPathways] = useState<PathwayItem[]>([]);
  const [progressRecords, setProgressRecords] = useState<ProgressRecord[]>([]);
  const [badgeCount, setBadgeCount] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('User');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadInitialTenAndBackgroundCatalog() {
      // 1. Immediate offline-first local catalog (first 10)
      const localData = await fetchCourses();
      const safeLocal = Array.isArray(localData)
        ? localData.map((c, i) => toCourseItem(c, i))
        : [];

      if (active && safeLocal.length > 0) {
        const first10Local = safeLocal.slice(0, 10);
        setInitialTen(first10Local);
        setAllCourses(safeLocal);
        setLoading(false);
      }

      // 2. Fetch first page for the initial 10, then load remaining pages in the background
      try {
        const firstPayload = await api.get<any>(endpoints.courses.list, {
          auth: false,
          signal: controller.signal,
        });
        if (!active) return;

        const firstPageCourses = extractCourseList(firstPayload);
        let catalog =
          firstPageCourses.length > 0
            ? mergeCourses(firstPageCourses, safeLocal)
            : safeLocal;

        if (catalog.length > 0) {
          setInitialTen(catalog.slice(0, 10));
          setAllCourses(catalog);
        }
        setLoading(false);

        let nextPath = resolveNextEndpoint(firstPayload?.next);
        let pageGuard = 0;

        while (nextPath && active && pageGuard < 20) {
          pageGuard += 1;
          const nextPayload = await api.get<any>(nextPath, {
            auth: false,
            signal: controller.signal,
          });
          if (!active) return;

          const pageCourses = extractCourseList(nextPayload);
          if (pageCourses.length === 0) break;

          catalog = mergeCourses(catalog, pageCourses);
          setAllCourses(catalog);

          nextPath = resolveNextEndpoint(nextPayload?.next);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Home API sync fallback to local courses:', err?.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    async function loadPathways() {
      try {
        const pathwaysEndpoint =
          (endpoints as any)?.pathways?.list || '/api/v1/pathways/';
        let currentPath: string | null = pathwaysEndpoint;
        let combined: PathwayItem[] = [];
        let pageGuard = 0;

        while (currentPath && active && pageGuard < 10) {
          pageGuard += 1;
          const payload = await api.get<any>(currentPath, {
            auth: false,
            signal: controller.signal,
          });
          if (!active) return;

          const pageItems = extractPathwayList(payload);
          if (pageItems.length > 0) {
            combined = mergePathways(combined, pageItems);
            setPathways(combined);
          }

          currentPath = resolveNextEndpoint(payload?.next);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Could not load pathways:', err?.message);
        }
      }
    }

    void loadInitialTenAndBackgroundCatalog();
    void loadPathways();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const controller = new AbortController();

      async function syncSessionAndProgress() {
        try {
          const savedName = await SecureStore.getItemAsync('userName');
          if (active && savedName) {
            setUserName(savedName);
          }
        } catch {
          console.log('Could not load user name');
        }

        try {
          const token = await SecureStore.getItemAsync('userToken');
          if (token && active) {
            const badgesEndpoint =
              (endpoints as any)?.badges?.list || '/api/v1/badges/';
            const [progressPayload, badgesPayload] = await Promise.all([
              api
                .get<any>(endpoints.progress.list, { signal: controller.signal })
                .catch(() => null),
              api
                .get<any>(badgesEndpoint, { signal: controller.signal })
                .catch(() => null),
            ]);
            if (active && progressPayload) {
              setProgressRecords(extractProgressRecords(progressPayload));
            }
            if (active && badgesPayload) {
              setBadgeCount(extractBadgeCount(badgesPayload));
            }
          } else if (active) {
            setProgressRecords([]);
            setBadgeCount(0);
          }
        } catch (err: any) {
          if (err?.name !== 'AbortError') {
            console.warn('Could not sync user progress:', err?.message);
          }
        }
      }

      void syncSessionAndProgress();

      return () => {
        active = false;
        controller.abort();
      };
    }, [])
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return initialTen;
    }
    return allCourses.filter((course) => matchesSearchQuery(course, q));
  }, [initialTen, allCourses, searchQuery]);

  const filteredPathways = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pathways;
    return pathways.filter((p) => matchesPathwayQuery(p, q));
  }, [pathways, searchQuery]);

  const continueLearningCourses = useMemo(() => {
    const activeRecords = progressRecords.filter(isInProgressRecord);
    if (activeRecords.length === 0) return [];

    const courseBySlug = new Map<string, Course>();
    for (const c of allCourses) {
      if (c.slug) {
        courseBySlug.set(String(c.slug).toLowerCase(), c);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const matched: Course[] = [];

    for (const rec of activeRecords) {
      const slug = String(rec.course_slug || rec.slug || '').trim();
      if (!slug) continue;
      const found = courseBySlug.get(slug.toLowerCase());
      const item: Course = found
        ? { ...found }
        : {
            id: slug,
            slug,
            title: rec.course_title || slug,
            image: '',
            level_label: 'In Progress',
          };

      if (q && !matchesSearchQuery(item, q)) {
        continue;
      }

      matched.push(item);
    }

    return matched;
  }, [progressRecords, allCourses, searchQuery]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.userInfo}
            onPress={() => router.push('/auth/login')}
            activeOpacity={0.7}
          >
            <Image
              source={require('../../../assets/images/kalro.png')}
              style={styles.avatar}
            />
            <View style={styles.userTextContainer}>
              <Text style={styles.userName}>{userName}</Text>
              <View style={styles.gamerscoreContainer}>
                <View style={styles.gBadge}>
                  <Text style={styles.gText}>G</Text>
                </View>
                <Text style={styles.scoreText}>{badgeCount}</Text>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.headerIcons}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => router.push('/webinars/webinars' as any)}
            >
              <Ionicons name="phone-portrait-outline" size={20} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => router.push('/notifications/notifications' as any)}
            >
              <Ionicons name="notifications-outline" size={20} color="#fff" />
              <View style={styles.badge}>
                <Text style={styles.badgeText}>2</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons
            name="search"
            size={20}
            color="#a0a0a0"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by crop, livestock or topic"
            placeholderTextColor="#a0a0a0"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Hero Cards (Horizontal Scroll) */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.heroScrollView}
            contentContainerStyle={styles.heroScrollContent}
          >
            {filteredCourses.map((course, index) => (
              <TouchableOpacity
                key={course.id || index}
                style={styles.heroCard}
                activeOpacity={0.8}
                onPress={() => router.push(`/course/${course.slug}` as any)}
              >
                <Image
                  source={
                    course.image
                      ? { uri: course.image }
                      : require('../../../assets/images/picha.jpg')
                  }
                  style={styles.heroImage}
                />
                <View style={styles.heroTextContainer}>
                  <Text style={styles.heroTitle}>{course.title}</Text>
                  <Text style={styles.heroSubtitle}>
                    {course.level_label || 'Learn More'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* KALRO Banner */}
        <TouchableOpacity style={styles.gamePassBanner}>
          <View style={styles.gamePassHeader}>
            <Ionicons name="bulb" size={24} color="#fff" />
            <Text style={styles.gamePassTitle}>Ready to grow with KALRO?</Text>
          </View>
          <Text style={styles.gamePassSubtitle}>
            Join over thousands of trainees
          </Text>
        </TouchableOpacity>

        {/* Continue Learning Section */}
        <Text style={styles.sectionTitle}>Continue learning</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
        >
          {continueLearningCourses.map((course, index) => (
            <TouchableOpacity
              key={`continue-${course.slug || course.id || index}`}
              style={styles.gameCard}
              activeOpacity={0.8}
              onPress={() => router.push(`/course/${course.slug}` as any)}
            >
              <Image
                source={
                  course.image
                    ? { uri: course.image }
                    : require('../../../assets/images/picha.jpg')
                }
                style={styles.gameImage}
              />
              <View style={styles.cardOverlay}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {course.title}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Pathways Section */}
        <Text style={[styles.sectionTitle, styles.pathwaySectionTitle]}>
          Pathways
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
        >
          {filteredPathways.map((pathway) => (
            <TouchableOpacity
              key={pathway.id || pathway.slug}
              style={styles.gameCard}
              activeOpacity={0.8}
              onPress={() =>
                router.push({
                  pathname: '/course/allcourses' as any,
                  params: { q: pathway.title },
                })
              }
            >
              <Image
                source={require('../../../assets/images/picha.jpg')}
                style={styles.gameImage}
              />
              <View style={styles.cardOverlay}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {pathway.title}
                </Text>
                <Text style={styles.pathwayMeta} numberOfLines={1}>
                  {pathway.course_count} courses · {pathway.total_hours}h
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  scrollContent: {
    paddingTop: Platform.OS === 'android' ? 40 : 10,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#333',
  },
  userTextContainer: {
    marginLeft: 10,
  },
  userName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  gamerscoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  gBadge: {
    backgroundColor: '#fff',
    borderRadius: 10,
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  gText: {
    color: '#000',
    fontSize: 10,
    fontWeight: 'bold',
  },
  scoreText: {
    color: '#a0a0a0',
    fontSize: 12,
  },
  headerIcons: {
    flexDirection: 'row',
  },
  iconButton: {
    backgroundColor: '#2a2a2a',
    padding: 10,
    borderRadius: 10,
    marginLeft: 10,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#107C10',
    borderRadius: 10,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#121212',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f1f1f',
    borderRadius: 25,
    paddingHorizontal: 15,
    height: 44,
    marginBottom: 20,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
  },
  loadingContainer: {
    height: 300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroScrollView: {
    marginBottom: 16,
  },
  heroScrollContent: {
    paddingHorizontal: 16,
    gap: 16,
  },
  heroCard: {
    width: 300,
    height: 400,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroTextContainer: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
  heroTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  heroSubtitle: {
    color: '#e0e0e0',
    fontSize: 14,
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  gamePassBanner: {
    backgroundColor: '#1a2639',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    marginHorizontal: 16,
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
  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  pathwaySectionTitle: {
    marginTop: 24,
  },
  horizontalScroll: {
    paddingHorizontal: 16,
  },
  gameCard: {
    width: 140,
    height: 200,
    marginRight: 12,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  gameImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  cardTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  pathwayMeta: {
    color: '#d0d0d0',
    fontSize: 11,
    marginTop: 2,
  },
});