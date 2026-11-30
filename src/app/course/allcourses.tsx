import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Platform,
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
    level_label: String(item.level_label || item.level || 'Beginner'),
    subject_label: String(item.subject_label || item.subject || 'General'),
    rating: item.rating ?? '4.0',
    lessons: item.lessons ?? 0,
    hours: item.hours ?? 1,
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

function matchesSearchQuery(course: any, q: string): boolean {
  if (!q) return true;
  const fields = [
    course?.title,
    course?.slug,
    course?.summary,
    course?.description,
    course?.subject_label,
    course?.level_label,
    ...(Array.isArray(course?.value_chains) ? course.value_chains : []),
  ];
  return fields.some((val) => String(val || '').toLowerCase().includes(q));
}

export default function AllCoursesScreen() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncingMore, setSyncingMore] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadAllCourses() {
      // 1. Immediate offline-first local fallback
      const localData = await fetchCourses();
      const safeLocal = Array.isArray(localData)
        ? localData.map((c, i) => toCourseItem(c, i))
        : [];

      if (active && safeLocal.length > 0) {
        setCourses(safeLocal);
        setLoading(false);
      }

      // 2. Fetch page 1 and walk pagination (pages 2..4) for all 62 courses
      try {
        const firstPayload = await api.get<any>(endpoints.courses.list, {
          auth: false,
          signal: controller.signal,
        });
        if (!active) return;

        if (typeof firstPayload?.count === 'number') {
          setTotalCount(firstPayload.count);
        }

        const firstPage = extractCourseList(firstPayload);
        let catalog =
          firstPage.length > 0 ? mergeCourses(firstPage, safeLocal) : safeLocal;

        if (catalog.length > 0) {
          setCourses(catalog);
        }
        setLoading(false);

        let nextPath = resolveNextEndpoint(firstPayload?.next);
        let pageGuard = 0;

        if (nextPath) {
          setSyncingMore(true);
        }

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
          setCourses(catalog);

          nextPath = resolveNextEndpoint(nextPayload?.next);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('AllCourses API sync fallback to local:', err?.message);
        }
      } finally {
        if (active) {
          setLoading(false);
          setSyncingMore(false);
        }
      }
    }

    void loadAllCourses();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((course) => matchesSearchQuery(course, q));
  }, [courses, searchQuery]);

  const displayedTotal = totalCount ?? courses.length;

  const renderCourseCard = ({ item }: { item: Course }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => router.push(`/course/${item.slug}` as any)}
    >
      <View style={styles.imageContainer}>
        <Image
          source={
            item.image
              ? { uri: item.image }
              : require('../../../assets/images/picha.jpg')
          }
          style={styles.cardImage}
        />
        <View style={styles.badge}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {item.level_label || 'Beginner'}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.courseTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.courseSub} numberOfLines={1}>
          {item.subject_label || 'Course'}
        </Text>

        <View style={styles.statRow}>
          <Ionicons name="star" size={13} color="#FFD700" />
          <Text style={styles.statText}>{item.rating ?? '4.0'}</Text>
          <Text style={styles.statDivider}>•</Text>
          <Text style={styles.statText}>{item.lessons ?? 0} Lessons</Text>
        </View>

        <Text style={styles.hoursText}>
          {item.hours ?? 1} Hr{(item.hours ?? 1) !== 1 ? 's' : ''}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>All Courses</Text>
            <Text style={styles.headerSubtitle}>
              {syncingMore
                ? `Loading ${courses.length} of ${displayedTotal} courses...`
                : `${filteredCourses.length} of ${displayedTotal} courses`}
            </Text>
          </View>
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
          placeholder="Search all 62 courses..."
          placeholderTextColor="#a0a0a0"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#a0a0a0" />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#107C10" />
        </View>
      ) : (
        <FlatList
          data={filteredCourses}
          keyExtractor={(item, index) => String(item.slug || item.id || index)}
          renderItem={renderCourseCard}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={40} color="#666" />
              <Text style={styles.emptyText}>No matching courses found</Text>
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
    backgroundColor: '#121212',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? 40 : 10,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    backgroundColor: '#242424',
    padding: 10,
    borderRadius: 12,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#3a3a3a',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#a0a0a0',
    fontSize: 12,
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    borderRadius: 25,
    paddingHorizontal: 15,
    height: 44,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#3a3a3a',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  card: {
    width: '48.2%',
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 135,
    backgroundColor: '#242424',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#107C10',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    maxWidth: '75%',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  cardFooter: {
    padding: 12,
  },
  courseTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
    minHeight: 36,
  },
  courseSub: {
    color: '#a0a0a0',
    fontSize: 12,
    marginBottom: 8,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  statText: {
    color: '#a0a0a0',
    fontSize: 12,
    marginLeft: 4,
  },
  statDivider: {
    color: '#a0a0a0',
    fontSize: 12,
    marginHorizontal: 6,
  },
  hoursText: {
    color: '#107C10',
    fontSize: 13,
    fontWeight: 'bold',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: '#a0a0a0',
    fontSize: 15,
    marginTop: 10,
  },
});