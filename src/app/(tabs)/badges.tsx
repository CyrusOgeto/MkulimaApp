import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DETAILED_COURSES } from '../../../Data/detailedcourses';
import { api } from '../../api/client';

interface CourseProgressItem {
  id: string;
  slug: string;
  title: string;
  completedLessons: number;
  totalLessons: number;
  percent: number;
  badgeTier: 'Earned' | 'In Progress' | 'Not Started';
  resumeLessonId?: string;
  resumeLessonTitle?: string;
  lastUpdated?: string;
}

interface EarnedBadgeItem {
  id: string;
  badgeId: string;
  courseSlug?: string;
  courseTitle: string;
  subjectLabel?: string;
  level?: string;
  earnedAt?: string;
}

function toNumber(val: any): number | undefined {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (!Number.isNaN(n)) return n;
  }
  return undefined;
}

function extractList(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function countLocalLessons(course: any): number {
  if (!course || typeof course !== 'object') return 0;
  const groups =
    course.modules || course.sections || course.curriculum || course.chapters;
  if (Array.isArray(groups) && groups.length > 0) {
    return groups.reduce((acc: number, g: any) => {
      const lessons = Array.isArray(g?.lessons)
        ? g.lessons
        : Array.isArray(g?.items)
        ? g.items
        : [];
      return acc + lessons.length;
    }, 0);
  }
  if (Array.isArray(course.lessons)) {
    return course.lessons.length;
  }
  return 0;
}

function normalizeProgressEntry(
  raw: any,
  index: number,
  localCoursesMap: Map<string, any>,
  completionsBySlug: Map<string, number>
): CourseProgressItem {
  const courseObj =
    raw?.course && typeof raw.course === 'object' ? raw.course : raw;

  const slug = String(
    raw?.course_slug ||
      raw?.slug ||
      courseObj?.slug ||
      `course-${index}`
  );

  const matchedLocal = localCoursesMap.get(slug.toLowerCase());

  const title = String(
    raw?.course_title ||
      raw?.title ||
      courseObj?.title ||
      matchedLocal?.title ||
      slug
  );

  const apiCompleted =
    toNumber(raw?.completed_lessons) ??
    toNumber(raw?.lessons_completed) ??
    toNumber(raw?.completed_count);

  const completedFromFeed = completionsBySlug.get(slug.toLowerCase());
  const completedLessons = apiCompleted ?? completedFromFeed ?? 0;

  const totalLessons =
    toNumber(raw?.total_lessons) ??
    toNumber(raw?.lessons_count) ??
    toNumber(raw?.total_count) ??
    countLocalLessons(matchedLocal) ??
    0;

  const rawPercent =
    toNumber(raw?.progress_percent) ??
    toNumber(raw?.completion_percentage) ??
    toNumber(raw?.percentage) ??
    toNumber(raw?.progress);

  let percent = 0;
  if (typeof rawPercent === 'number') {
    percent =
      rawPercent > 0 && rawPercent <= 1
        ? Math.round(rawPercent * 100)
        : Math.max(0, Math.min(100, Math.round(rawPercent)));
  } else if (totalLessons > 0) {
    percent = Math.max(
      0,
      Math.min(100, Math.round((completedLessons / totalLessons) * 100))
    );
  }

  const isCompletedFlag = Boolean(raw?.completed || raw?.is_completed);
  const badgeTier: CourseProgressItem['badgeTier'] =
    isCompletedFlag || percent >= 100
      ? 'Earned'
      : percent > 0 || completedLessons > 0
      ? 'In Progress'
      : 'Not Started';

  const nextLesson =
    raw?.next_lesson ||
    raw?.resume_lesson ||
    raw?.current_lesson ||
    raw?.last_lesson ||
    null;

  const resumeLessonId =
    raw?.resume_lesson_id ||
    raw?.next_lesson_id ||
    raw?.last_lesson_id ||
    (nextLesson?.id != null ? String(nextLesson.id) : undefined);

  const resumeLessonTitle =
    raw?.resume_lesson_title ||
    nextLesson?.title ||
    nextLesson?.name ||
    undefined;

  const lastUpdated =
    raw?.updated_at || raw?.last_accessed || raw?.modified_at || undefined;

  return {
    id: String(raw?.id ?? `${slug}-${index}`),
    slug,
    title,
    completedLessons,
    totalLessons,
    percent,
    badgeTier,
    resumeLessonId,
    resumeLessonTitle,
    lastUpdated,
  };
}

function normalizeBadgeEntry(raw: any, index: number): EarnedBadgeItem {
  const badgeId = String(
    raw?.badgeId ?? raw?.badge_id ?? raw?.code ?? raw?.id ?? `BADGE-${index + 1}`
  );
  const courseObj =
    raw?.course && typeof raw.course === 'object' ? raw.course : null;
  const courseSlug =
    raw?.courseSlug ?? raw?.course_slug ?? courseObj?.slug ?? undefined;
  const courseTitle = String(
    raw?.courseTitle ??
      raw?.course_title ??
      raw?.title ??
      raw?.name ??
      courseObj?.title ??
      'KALRO Badge'
  );
  const subjectLabel =
    raw?.subjectLabel ??
    raw?.subject_label ??
    raw?.subject ??
    courseObj?.subject_label ??
    courseObj?.subject ??
    undefined;
  const level = raw?.level ?? courseObj?.level ?? undefined;
  const earnedAt =
    raw?.earnedAt ??
    raw?.earned_at ??
    raw?.issued_at ??
    raw?.created_at ??
    undefined;

  return {
    id: String(raw?.id ?? `${badgeId}-${index}`),
    badgeId,
    courseSlug: courseSlug ? String(courseSlug) : undefined,
    courseTitle,
    subjectLabel: subjectLabel ? String(subjectLabel) : undefined,
    level: level ? String(level) : undefined,
    earnedAt: earnedAt ? String(earnedAt) : undefined,
  };
}

async function fetchResumeLesson(
  slug: string
): Promise<{ id?: string; title?: string }> {
  const lookups = [
    () => api.progress.resume(slug),
    () => api.lessons.lastLesson(slug),
  ];

  for (const runLookup of lookups) {
    try {
      const data = await runLookup();
      if (!data) continue;
      const lessonObj = data?.lesson ?? data?.next_lesson ?? data;
      const id =
        data?.lesson_id ??
        data?.resume_lesson_id ??
        (lessonObj?.id != null ? String(lessonObj.id) : undefined);
      const title =
        data?.lesson_title ??
        data?.resume_lesson_title ??
        lessonObj?.title ??
        lessonObj?.name ??
        undefined;
      if (id || title) {
        return { id: id != null ? String(id) : undefined, title };
      }
    } catch {
      // Ignore optional resume lookup failure
    }
  }
  return {};
}

export default function BadgesScreen() {
  const [username, setUsername] = useState('');
  const [items, setItems] = useState<CourseProgressItem[]>([]);
  const [badges, setBadges] = useState<EarnedBadgeItem[]>([]);
  const [badgeSearch, setBadgeSearch] = useState('');
  const [streakDays, setStreakDays] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'EARNED' | 'IN_PROGRESS'>('ALL');
  const [apiCount, setApiCount] = useState<number | null>(null);

  const localCoursesMap = useMemo(() => {
    const map = new Map<string, any>();
    const list = Array.isArray(DETAILED_COURSES) ? DETAILED_COURSES : [];
    for (const c of list) {
      if (c?.slug) {
        map.set(String(c.slug).toLowerCase(), c);
      }
    }
    return map;
  }, []);

  const loadProgress = useCallback(
    async (isRefresh = false, silent = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (!silent) {
        setLoading(true);
      }
      if (!silent) setErrorMsg('');

      try {
        const storedName = await SecureStore.getItemAsync('userName');
        if (storedName) setUsername(storedName);

        const [payload, compPayload, streakPayload, badgesPayload] =
          await Promise.all([
            api.progress.list(),
            api.progress.completions().catch(() => null),
            api.progress.streak().catch(() => null),
            api.get<any>('/api/v1/badges/').catch(() => null),
          ]);

        if (badgesPayload) {
          const rawBadges = extractList(badgesPayload);
          setBadges(
            rawBadges.map((b: any, idx: number) => normalizeBadgeEntry(b, idx))
          );
        }

        const rawList = extractList(payload);
        const totalReported =
          typeof payload?.count === 'number' ? payload.count : rawList.length;
        setApiCount(totalReported);

        const completionsBySlug = new Map<string, number>();
        if (compPayload) {
          const compList = extractList(compPayload);
          for (const c of compList) {
            const s = String(
              c?.course_slug || c?.slug || c?.course?.slug || ''
            ).toLowerCase();
            if (!s) continue;
            const countVal = toNumber(c?.completed_lessons) ?? 1;
            completionsBySlug.set(
              s,
              (completionsBySlug.get(s) ?? 0) + countVal
            );
          }
        }

        if (streakPayload) {
          const days =
            toNumber(streakPayload?.current_streak) ??
            toNumber(streakPayload?.streak_days) ??
            toNumber(streakPayload?.streak) ??
            toNumber(streakPayload?.days);
          if (typeof days === 'number') setStreakDays(days);
        }

        let normalized: CourseProgressItem[] = [];
        if (rawList.length > 0) {
          normalized = rawList.map((entry: any, idx: number) =>
            normalizeProgressEntry(
              entry,
              idx,
              localCoursesMap,
              completionsBySlug
            )
          );
        } else {
          normalized = Array.isArray(DETAILED_COURSES)
            ? DETAILED_COURSES.map((c: any, idx: number) =>
                normalizeProgressEntry(
                  {
                    id: c?.id ?? `local-${idx}`,
                    slug: c?.slug ?? `course-${idx}`,
                    title: c?.title ?? `Course ${idx + 1}`,
                    completed_lessons: 0,
                    total_lessons: countLocalLessons(c),
                    progress_percent: 0,
                  },
                  idx,
                  localCoursesMap,
                  completionsBySlug
                )
              )
            : [];
        }

        const hydrated = await Promise.all(
          normalized.map(async (course) => {
            if (
              course.badgeTier === 'In Progress' &&
              !course.resumeLessonId &&
              course.slug
            ) {
              const resume = await fetchResumeLesson(course.slug);
              if (resume.id || resume.title) {
                return {
                  ...course,
                  resumeLessonId: resume.id ?? course.resumeLessonId,
                  resumeLessonTitle: resume.title ?? course.resumeLessonTitle,
                };
              }
            }
            return course;
          })
        );

        setItems(hydrated);
      } catch (err: any) {
        if (!silent) {
          setErrorMsg(err?.message || 'Failed to load course progress.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [localCoursesMap]
  );

  useFocusEffect(
    useCallback(() => {
      void loadProgress(false, items.length > 0);
    }, [loadProgress, items.length])
  );

  const earnedCount = useMemo(
    () =>
      badges.length > 0
        ? badges.length
        : items.filter((i) => i.badgeTier === 'Earned').length,
    [badges.length, items]
  );

  const filteredBadges = useMemo(() => {
    const q = badgeSearch.trim().toLowerCase();
    if (!q) return badges;
    return badges.filter((b) => {
      const titleMatch = String(b.courseTitle || '').toLowerCase().includes(q);
      const idMatch = String(b.badgeId || '').toLowerCase().includes(q);
      const subjectMatch = String(b.subjectLabel || '')
        .toLowerCase()
        .includes(q);
      const levelMatch = String(b.level || '').toLowerCase().includes(q);
      return titleMatch || idMatch || subjectMatch || levelMatch;
    });
  }, [badges, badgeSearch]);

  const inProgressCount = useMemo(
    () => items.filter((i) => i.badgeTier === 'In Progress').length,
    [items]
  );

  const overallPercent = useMemo(() => {
    if (items.length === 0) return 0;
    const sum = items.reduce((acc, cur) => acc + cur.percent, 0);
    return Math.round(sum / items.length);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'EARNED') {
      return items.filter((i) => i.badgeTier === 'Earned');
    }
    if (filter === 'IN_PROGRESS') {
      return items.filter((i) => i.badgeTier === 'In Progress');
    }
    return items;
  }, [items, filter]);

  const handleOpenCourse = (item: CourseProgressItem) => {
    if (item.resumeLessonId) {
      router.push({
        pathname: '/course/[slug]/lesson/[lessonId]',
        params: {
          slug: item.slug,
          lessonId: String(item.resumeLessonId),
          title: item.resumeLessonTitle || item.title,
        },
      });
      return;
    }

    router.push({
      pathname: '/course/[slug]',
      params: { slug: item.slug },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* TOP BAR */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.75}
        >
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.topHeaderText}>
          <Text style={styles.topTitle} numberOfLines={1}>
            Course Badges &amp; Progress
          </Text>
          <Text style={styles.topSubtitle} numberOfLines={1}>
            {username || 'Learner'} · /api/v1/progress/
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadProgress(true, false)}
            tintColor="#4cd964"
          />
        }
      >
        {/* SUMMARY PILLS */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Summary</Text>
          <View style={styles.pillRow}>
            <View style={styles.pill}>
              <Ionicons name="ribbon-outline" size={14} color="#4cd964" />
              <Text style={styles.pillText}>Earned: {earnedCount}</Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="trending-up-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>In progress: {inProgressCount}</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Overall: {overallPercent}%</Text>
            </View>
            {streakDays !== null && (
              <View style={styles.pill}>
                <Ionicons name="flame-outline" size={14} color="#4cd964" />
                <Text style={styles.pillText}>Streak: {streakDays}d</Text>
              </View>
            )}
            {apiCount !== null && (
              <View style={styles.pill}>
                <Text style={styles.pillText}>API records: {apiCount}</Text>
              </View>
            )}
          </View>
        </View>

        {/* EARNED BADGES & SEARCH */}
        {!loading && (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Badges ({filteredBadges.length})</Text>

            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={16} color="#9e9e9e" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search badges by course, ID or topic..."
                placeholderTextColor="#9e9e9e"
                value={badgeSearch}
                onChangeText={setBadgeSearch}
                autoCorrect={false}
              />
              {badgeSearch.length > 0 && (
                <TouchableOpacity
                  onPress={() => setBadgeSearch('')}
                  activeOpacity={0.75}
                >
                  <Ionicons name="close-circle" size={16} color="#9e9e9e" />
                </TouchableOpacity>
              )}
            </View>

            {filteredBadges.length === 0 ? (
              <Text style={styles.mutedText}>
                {badgeSearch.trim()
                  ? `No badges match "${badgeSearch.trim()}".`
                  : 'No badges earned yet from /api/v1/badges/.'}
              </Text>
            ) : (
              <View style={styles.listGap}>
                {filteredBadges.map((badge) => (
                  <TouchableOpacity
                    key={badge.id}
                    style={styles.badgeRow}
                    activeOpacity={0.75}
                    onPress={() => {
                      if (badge.courseSlug) {
                        router.push({
                          pathname: '/course/[slug]',
                          params: { slug: badge.courseSlug },
                        });
                      }
                    }}
                  >
                    <View style={styles.courseHeader}>
                      <View style={styles.courseTitleWrap}>
                        <Ionicons name="ribbon" size={16} color="#4cd964" />
                        <Text style={styles.courseTitle} numberOfLines={2}>
                          {badge.courseTitle}
                        </Text>
                      </View>
                      <View style={[styles.statusPill, styles.pillActive]}>
                        <Text style={styles.statusPillText}>{badge.badgeId}</Text>
                      </View>
                    </View>
                    <View style={styles.metaFooter}>
                      <Text style={styles.mutedText}>
                        {[badge.subjectLabel, badge.level]
                          .filter(Boolean)
                          .join(' · ') || 'KALRO Verified Badge'}
                      </Text>
                      {badge.earnedAt && (
                        <Text style={styles.mutedText}>{badge.earnedAt}</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* FILTER PILLS */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Filter</Text>
          <View style={styles.pillRow}>
            <TouchableOpacity
              style={[styles.pill, filter === 'ALL' && styles.pillActive]}
              onPress={() => setFilter('ALL')}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>All ({items.length})</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.pill, filter === 'IN_PROGRESS' && styles.pillActive]}
              onPress={() => setFilter('IN_PROGRESS')}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>In progress ({inProgressCount})</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.pill, filter === 'EARNED' && styles.pillActive]}
              onPress={() => setFilter('EARNED')}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>Earned ({earnedCount})</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.mutedText}>Loading progress...</Text>
          </View>
        )}

        {!loading && errorMsg !== '' && (
          <View style={styles.block}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <View style={styles.pillRow}>
              <TouchableOpacity
                style={styles.pill}
                onPress={() => loadProgress(false, false)}
                activeOpacity={0.75}
              >
                <Ionicons name="refresh-outline" size={14} color="#fff" />
                <Text style={styles.pillText}>Retry</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* COURSE PROGRESS LIST */}
        {!loading && (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Courses</Text>

            {filteredItems.length === 0 ? (
              <Text style={styles.mutedText}>
                No course progress records in this view yet.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {filteredItems.map((course) => {
                  const isEarned = course.badgeTier === 'Earned';
                  const isStarted = course.badgeTier === 'In Progress';

                  return (
                    <TouchableOpacity
                      key={course.id}
                      style={styles.courseRow}
                      onPress={() => handleOpenCourse(course)}
                      activeOpacity={0.75}
                    >
                      <View style={styles.courseHeader}>
                        <View style={styles.courseTitleWrap}>
                          <Ionicons
                            name={
                              isEarned
                                ? 'ribbon'
                                : isStarted
                                ? 'play-circle-outline'
                                : 'ellipse-outline'
                            }
                            size={16}
                            color={isEarned ? '#4cd964' : '#fff'}
                          />
                          <Text style={styles.courseTitle} numberOfLines={2}>
                            {course.title}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.statusPill,
                            isEarned && styles.pillActive,
                          ]}
                        >
                          <Text style={styles.statusPillText}>
                            {course.percent}% · {course.badgeTier}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            { width: `${course.percent}%` },
                          ]}
                        />
                      </View>

                      <View style={styles.metaFooter}>
                        <Text style={styles.mutedText}>
                          {course.totalLessons > 0
                            ? `${course.completedLessons}/${course.totalLessons} lessons`
                            : `${course.completedLessons} lessons completed`}
                        </Text>
                        <Text style={styles.mutedText}>
                          {course.resumeLessonId ? 'Resume lesson' : 'Open course'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        )}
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
  block: {
    gap: 10,
  },
  blockTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
    paddingVertical: 2,
  },
  badgeRow: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 12,
    padding: 14,
    gap: 8,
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
  },
  pillActive: {
    borderColor: '#4cd964',
    backgroundColor: '#1b2b1e',
  },
  pillText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  listGap: {
    gap: 12,
  },
  courseRow: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  courseTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  courseTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  statusPill: {
    backgroundColor: '#141414',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  barTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#121212',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#4cd964',
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mutedText: {
    color: '#9e9e9e',
    fontSize: 12,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    color: '#ff5252',
    fontSize: 13,
  },
});