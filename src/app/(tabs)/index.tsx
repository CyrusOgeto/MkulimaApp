import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';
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

import { api, endpoints } from '../../api/client';
import { Course, fetchCourses } from '../../../Data/coursedata';

interface ProgressRecord {
  course_slug?: string;
  slug?: string;
  course_title?: string;
  completed_count?: number;
  total_count?: number;
  percent?: number;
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
    .map((item: any, idx: number) => ({
      ...item,
      id: item.id ?? item.slug ?? idx,
      slug: item.slug ?? String(item.id ?? idx),
      title: item.title || item.name || 'Untitled Course',
      image: item.image || item.thumbnail || item.cover_image || '',
      level_label: item.level_label || item.level || 'Learn More',
    }));
}

function extractProgressRecords(payload: any): ProgressRecord[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.progress)) return payload.progress;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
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

export default function HomeScreen() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [progressRecords, setProgressRecords] = useState<ProgressRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('User');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadData() {
      try {
        const savedName = await SecureStore.getItemAsync('userName');
        if (active && savedName) {
          setUserName(savedName);
        }
      } catch {
        console.log('Could not load user name');
      }

      // 1. Immediate offline-first local catalog
      const localData = await fetchCourses();
      if (active && Array.isArray(localData) && localData.length > 0) {
        setCourses(localData);
        setLoading(false);
      }

      // 2. Sync live courses and user progress from API via centralized client
      try {
        const remotePayload = await api.get<any>(endpoints.courses.list, {
          auth: false,
          signal: controller.signal,
        });
        if (!active) return;

        const remoteCourses = extractCourseList(remotePayload);
        if (remoteCourses.length > 0) {
          setCourses(remoteCourses);
        }

        const token = await SecureStore.getItemAsync('userToken');
        if (token && active) {
          const progressPayload = await api
            .get<any>(endpoints.progress.list, { signal: controller.signal })
            .catch(() => null);
          if (active && progressPayload) {
            setProgressRecords(extractProgressRecords(progressPayload));
          }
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

    void loadData();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((course) => {
      const titleMatch = String(course.title || '').toLowerCase().includes(q);
      const levelMatch = String(course.level_label || '').toLowerCase().includes(q);
      const slugMatch = String(course.slug || '').toLowerCase().includes(q);
      return titleMatch || levelMatch || slugMatch;
    });
  }, [courses, searchQuery]);

  const continueLearningCourses = useMemo(() => {
    const activeRecords = progressRecords.filter(isInProgressRecord);
    if (activeRecords.length === 0) return [];

    const courseBySlug = new Map<string, Course>();
    for (const c of courses) {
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

      if (q) {
        const titleMatch = String(item.title || '').toLowerCase().includes(q);
        const slugMatch = String(item.slug || '').toLowerCase().includes(q);
        if (!titleMatch && !slugMatch) continue;
      }

      matched.push(item);
    }

    return matched;
  }, [progressRecords, courses, searchQuery]);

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
                <Text style={styles.scoreText}>140</Text>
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
            <TouchableOpacity style={styles.iconButton}>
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
});