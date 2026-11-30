import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Course, fetchCourses } from '../../../Data/coursedata';
import { API_ORIGIN, api } from '../../api/client';

interface SubjectItem {
  id: string;
  slug: string;
  label: string;
  icon?: string;
  description?: string;
  order?: number;
  course_count: number;
}

const SUBJECTS_ENDPOINT = '/api/v1/subjects/';

function normalizeImageUrl(rawImage: any): string {
  if (typeof rawImage !== 'string' || !rawImage.trim()) return '';
  const trimmed = rawImage.trim();
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('/')) return `${API_ORIGIN}${trimmed}`;
  return trimmed;
}

function extractSubjects(payload: any): SubjectItem[] {
  const raw = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.results)
    ? payload.results
    : Array.isArray(payload?.subjects)
    ? payload.subjects
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  return raw
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any, idx: number) => ({
      id: String(item.id ?? item.slug ?? idx),
      slug: String(item.slug ?? item.id ?? idx),
      label: String(item.label || item.name || item.title || 'Subject'),
      icon: typeof item.icon === 'string' ? item.icon : '',
      description: typeof item.description === 'string' ? item.description : '',
      order: typeof item.order === 'number' ? item.order : idx,
      course_count:
        typeof item.course_count === 'number'
          ? item.course_count
          : Number(item.course_count) || 0,
    }))
    .sort((a: SubjectItem, b: SubjectItem) => (a.order ?? 0) - (b.order ?? 0));
}

export default function CoursesScreen() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadData() {
      const localCourses = await fetchCourses();
      const safeCourses = Array.isArray(localCourses) ? localCourses : [];

      if (active) {
        setCourses(safeCourses);
      }

      try {
        const subjectPayload = await api.get<any>(SUBJECTS_ENDPOINT, {
          auth: false,
          signal: controller.signal,
        });
        if (!active) return;

        const fetchedSubjects = extractSubjects(subjectPayload);
        if (fetchedSubjects.length > 0) {
          setSubjects(fetchedSubjects);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Could not load subjects from API:', err?.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const displayedSubjects = useMemo(() => {
    if (subjects.length > 0) return subjects;

    const grouped = new Map<string, SubjectItem>();
    for (const c of courses) {
      const label = String(
        (c as any).subject_label || (c as any).subject || ''
      ).trim();
      if (!label) continue;
      const slug = String((c as any).subject || label)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      if (!grouped.has(slug)) {
        grouped.set(slug, {
          id: slug,
          slug,
          label,
          course_count: 1,
        });
      }
    }
    return Array.from(grouped.values());
  }, [subjects, courses]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  // Split data for the different sections
  const featuredCourse = courses[0];
  const gameDeals = courses.slice(1, 4);
  const newGames = courses.slice(4, 8);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image
              source={require('../../../assets/images/kalro.png')}
              style={styles.avatar}
            />
            <Text style={styles.headerTitle}>Courses</Text>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => router.push('/course/allcourses' as any)}
            >
              <Ionicons name="search" size={22} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Hero Carousel */}
        {featuredCourse && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.heroScrollView}
            contentContainerStyle={styles.heroScrollContent}
          >
            {/* Main Hero Card */}
            <TouchableOpacity
              style={styles.heroCard}
              activeOpacity={0.8}
              onPress={() => router.push(`/course/${featuredCourse.slug}` as any)}
            >
              <Image
                source={
                  featuredCourse.image
                    ? { uri: featuredCourse.image }
                    : require('../../../assets/images/picha.jpg')
                }
                style={styles.heroImage}
              />
              <View style={styles.heroTextContainer}>
                <Text style={styles.heroTitle}>{featuredCourse.title}</Text>
                <Text style={styles.heroSubtitle}>Start learning today</Text>
              </View>
            </TouchableOpacity>

            {/* Secondary Hero Card */}
            {courses[1] && (
              <TouchableOpacity
                style={styles.heroCard}
                activeOpacity={0.8}
                onPress={() => router.push(`/course/${courses[1].slug}` as any)}
              >
                <Image
                  source={
                    courses[1].image
                      ? { uri: courses[1].image }
                      : require('../../../assets/images/picha.jpg')
                  }
                  style={styles.heroImage}
                />
                <View style={styles.heroTextContainer}>
                  <Text style={styles.heroTitle}>{courses[1].title}</Text>
                  <Text style={styles.heroSubtitle}>Start learning today</Text>
                </View>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

        {/* Section: Explore by subject */}
        <View style={styles.subjectSection}>
          <Text style={styles.sectionTitle}>Explore by subject</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subjectHorizontalScroll}
          >
            {displayedSubjects.map((subject) => (
              <TouchableOpacity
                key={subject.id}
                style={styles.subjectSquareCard}
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: '/course/allcourses',
                    params: { subject: subject.slug, label: subject.label },
                  } as any)
                }
              >
                <Text style={styles.subjectSquareTitle} numberOfLines={3}>
                  {subject.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Section: Popular Courses */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Popular Courses</Text>
          <TouchableOpacity
            onPress={() => router.push('/course/allcourses' as any)}
          >
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
        >
          {gameDeals.map((course) => (
            <TouchableOpacity
              key={course.id}
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => router.push(`/course/${course.slug}` as any)}
            >
              <View style={styles.imageContainer}>
                <Image
                  source={
                    course.image
                      ? { uri: course.image }
                      : require('../../../assets/images/picha.jpg')
                  }
                  style={styles.cardImage}
                />
                {/* Level Badge */}
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{course.level_label}</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.statRow}>
                  <Ionicons name="star" size={14} color="#FFD700" />
                  <Text style={styles.statText}>{course.rating}</Text>
                  <Text style={styles.statDivider}>•</Text>
                  <Text style={styles.statText}>{course.lessons} Lessons</Text>
                </View>
                <Text style={styles.priceText}>
                  {course.hours} Hr{course.hours !== 1 ? 's' : ''}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Section: New Courses */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>New Courses</Text>
          <TouchableOpacity
            onPress={() => router.push('/course/allcourses' as any)}
          >
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
        >
          {newGames.map((course) => (
            <TouchableOpacity
              key={course.id}
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => router.push(`/course/${course.slug}` as any)}
            >
              <View style={styles.imageContainer}>
                <Image
                  source={
                    course.image
                      ? { uri: course.image }
                      : require('../../../assets/images/picha.jpg')
                  }
                  style={styles.cardImage}
                />
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.newCourseTitle} numberOfLines={1}>
                  {course.title}
                </Text>
                <Text style={styles.newCourseSub}>{course.subject_label}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingTop: Platform.OS === 'android' ? 40 : 10,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 12,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerRight: {
    flexDirection: 'row',
  },
  iconButton: {
    backgroundColor: '#2a2a2a',
    padding: 10,
    borderRadius: 12,
    marginLeft: 10,
  },
  heroScrollView: {
    marginBottom: 26,
  },
  heroScrollContent: {
    paddingHorizontal: 16,
  },
  heroCard: {
    width: 340,
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroTextContainer: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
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
    color: '#d1d1d1',
    fontSize: 14,
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  subjectSection: {
    marginBottom: 28,
  },
  subjectHorizontalScroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  subjectSquareCard: {
    width: 112,
    height: 112,
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3a3a3a',
  },
  subjectSquareTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 17,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  seeAllText: {
    color: '#a0a0a0',
    fontSize: 14,
    fontWeight: '600',
  },
  horizontalScroll: {
    paddingHorizontal: 16,
    marginBottom: 30,
  },
  card: {
    width: 160,
    marginRight: 12,
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    overflow: 'hidden',
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 160,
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
    backgroundColor: '#FFD700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeText: {
    color: '#000',
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  cardFooter: {
    padding: 12,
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
  priceText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: 'bold',
  },
  newCourseTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  newCourseSub: {
    color: '#a0a0a0',
    fontSize: 12,
  },
});