import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DETAILED_COURSES } from '../../../Data/detailedcourses';
import { api, endpoints } from '../../api/client';
import {
  getOfflineCourse,
  isCourseSavedOffline,
  removeOfflineCourse,
  saveCourseOffline,
} from '../../api/offlineCourseStorage';

interface LessonItem {
  id: string | number;
  slug?: string;
  title: string;
  type?: 'video' | 'resource' | 'quiz' | 'text' | string;
  minutes?: number;
  preview?: boolean;
  video_url?: string;
  file_url?: string;
  pdf_url?: string;
  url?: string;
}

interface CurriculumModule {
  id?: string | number;
  title: string;
  lessons: LessonItem[];
}

function getLessonIconName(type?: string): keyof typeof Ionicons.glyphMap {
  switch (type) {
    case 'video':
      return 'play-circle-outline';
    case 'resource':
    case 'pdf':
      return 'cloud-download-outline';
    case 'quiz':
      return 'help-circle-outline';
    default:
      return 'document-text-outline';
  }
}

function normalizeModules(source: any): CurriculumModule[] {
  const rawList = Array.isArray(source)
    ? source
    : Array.isArray(source?.modules)
    ? source.modules
    : Array.isArray(source?.curriculum)
    ? source.curriculum
    : Array.isArray(source?.sections)
    ? source.sections
    : [];

  return rawList.map((mod: any, idx: number) => ({
    id: mod?.id ?? `module-${idx}`,
    title: mod?.title || mod?.name || `Module ${idx + 1}`,
    lessons: Array.isArray(mod?.lessons)
      ? mod.lessons
      : Array.isArray(mod?.items)
      ? mod.items
      : [],
  }));
}

export default function CourseDetailScreen() {
  const { slug, tab } = useLocalSearchParams<{ slug: string; tab?: string }>();
  const courseSlug = Array.isArray(slug) ? slug[0] : slug || '';

  const [activeTab, setActiveTab] = useState<'overview' | 'curriculum'>(
    tab === 'curriculum' ? 'curriculum' : 'overview'
  );
  const [openModuleIdx, setOpenModuleIdx] = useState<number>(0);
  const [remoteCourse, setRemoteCourse] = useState<any>(null);
  const [remoteModules, setRemoteModules] = useState<CurriculumModule[] | null>(
    null
  );
  const [syncing, setSyncing] = useState<boolean>(false);
  const [savedOffline, setSavedOffline] = useState<boolean>(false);
  const [savingOffline, setSavingOffline] = useState<boolean>(false);
  const [offlineStatus, setOfflineStatus] = useState<string>('');

  // 1. Find the course from the local detailedcourses.ts file
  const localCourse = useMemo(() => {
    return DETAILED_COURSES.find(
      (c) => String(c.slug).toLowerCase() === courseSlug.toLowerCase()
    );
  }, [courseSlug]);

  // Load saved offline course bundle if present + sync live course detail & curriculum
  useEffect(() => {
    if (!courseSlug) return;
    let active = true;
    const controller = new AbortController();

    async function loadOfflineAndSyncFromApi() {
      try {
        const offlineBundle = await getOfflineCourse(courseSlug);
        const alreadySaved = await isCourseSavedOffline(courseSlug);
        if (active) {
          setSavedOffline(alreadySaved || Boolean(offlineBundle));
          if (offlineBundle?.course && typeof offlineBundle.course === 'object') {
            setRemoteCourse((prev: any) => prev ?? offlineBundle.course);
            const offlineMods = normalizeModules(offlineBundle.course);
            if (offlineMods.length > 0) {
              setRemoteModules((prev) => prev ?? offlineMods);
            } else if (
              Array.isArray(offlineBundle.lessons) &&
              offlineBundle.lessons.length > 0
            ) {
              setRemoteModules((prev) =>
                prev ?? [
                  {
                    id: `${courseSlug}-offline-lessons`,
                    title: 'Course Lessons',
                    lessons: offlineBundle.lessons,
                  },
                ]
              );
            }
          }
        }
      } catch {
        // Ignore offline read errors
      }

      setSyncing(true);
      try {
        const [detailRes, curriculumRes] = await Promise.allSettled([
          api.get<any>(endpoints.courses.detail(courseSlug), {
            auth: false,
            signal: controller.signal,
          }),
          api.get<any>(endpoints.courses.curriculum(courseSlug), {
            auth: false,
            signal: controller.signal,
          }),
        ]);

        if (!active) return;

        if (detailRes.status === 'fulfilled' && detailRes.value) {
          const payload = detailRes.value?.course ?? detailRes.value;
          if (payload && typeof payload === 'object') {
            setRemoteCourse(payload);
            const embeddedMods = normalizeModules(payload);
            if (embeddedMods.length > 0) {
              setRemoteModules(embeddedMods);
            }
          }
        }

        if (curriculumRes.status === 'fulfilled' && curriculumRes.value) {
          const parsedMods = normalizeModules(curriculumRes.value);
          if (parsedMods.length > 0) {
            setRemoteModules(parsedMods);
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Course API sync fallback to local data:', err?.message);
        }
      } finally {
        if (active) setSyncing(false);
      }
    }

    void loadOfflineAndSyncFromApi();

    return () => {
      active = false;
      controller.abort();
    };
  }, [courseSlug]);

  const handleToggleSaveOffline = async () => {
    if (!courseSlug || savingOffline) return;

    if (savedOffline) {
      setSavingOffline(true);
      setOfflineStatus('');
      try {
        await removeOfflineCourse(courseSlug);
        setSavedOffline(false);
      } finally {
        setSavingOffline(false);
      }
      return;
    }

    setSavingOffline(true);
    setOfflineStatus('Saving for offline...');
    try {
      await saveCourseOffline(courseSlug, (label) => {
        setOfflineStatus(label);
      });
      setSavedOffline(true);
      setOfflineStatus('');
    } catch {
      setOfflineStatus('Could not save offline');
    } finally {
      setSavingOffline(false);
    }
  };

  const course = useMemo(() => {
    if (!localCourse && !remoteCourse) return null;
    return {
      ...localCourse,
      ...remoteCourse,
      title: remoteCourse?.title || localCourse?.title || courseSlug,
      image: remoteCourse?.image || remoteCourse?.thumbnail || localCourse?.image,
      level_label:
        remoteCourse?.level_label ||
        remoteCourse?.level ||
        localCourse?.level_label ||
        'Beginner',
      rating: remoteCourse?.rating ?? localCourse?.rating ?? '4.8',
      reviews: remoteCourse?.reviews ?? localCourse?.reviews ?? 0,
      hours: remoteCourse?.hours ?? localCourse?.hours ?? 1,
      lessons: remoteCourse?.lessons ?? localCourse?.lessons ?? 0,
      description: remoteCourse?.description || localCourse?.description,
      summary: remoteCourse?.summary || localCourse?.summary,
    };
  }, [localCourse, remoteCourse, courseSlug]);

  // 2. Extract modules (prefer live API modules when available, fallback to local)
  const modules: CurriculumModule[] = useMemo(() => {
    if (remoteModules && remoteModules.length > 0) {
      return remoteModules;
    }
    return normalizeModules(course);
  }, [remoteModules, course]);

  const totalMinutes = useMemo(() => {
    return modules.reduce(
      (sum, mod) =>
        sum +
        mod.lessons.reduce(
          (mSum, lesson) => mSum + (Number(lesson.minutes) || 0),
          0
        ),
      0
    );
  }, [modules]);

  const totalHours = Math.max(
    1,
    Math.round(totalMinutes / 60) || Number(course?.hours) || 1
  );

  const handleStartLearning = () => {
    router.push({
      pathname: '/auth/login',
      params: {
        redirectTo: `/course/${courseSlug}`,
        tab: 'curriculum',
      },
    });
  };

  const handleLessonPress = (lesson: LessonItem) => {
    const lessonId = lesson.slug || lesson.id;
    router.push({
      pathname: `/course/${courseSlug}/lesson/[lessonId]` as any,
      params: {
        lessonId: String(lessonId),
        title: lesson.title,
        type: lesson.type || 'text',
        mediaUrl:
          lesson.video_url ||
          lesson.file_url ||
          lesson.pdf_url ||
          lesson.url ||
          '',
      },
    });
  };

  // If the course isn't found in local or remote data
  if (!course) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        {syncing ? (
          <ActivityIndicator size="large" color="#107C10" />
        ) : (
          <>
            <Text style={styles.errorText}>Course not found.</Text>
            <TouchableOpacity
              style={styles.backButtonError}
              onPress={() => router.back()}
            >
              <Text style={styles.backButtonErrorText}>Go Back</Text>
            </TouchableOpacity>
          </>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.heroContainer}>
          {course.image ? (
            <Image source={{ uri: course.image }} style={styles.heroImage} />
          ) : (
            <View style={[styles.heroImage, { backgroundColor: '#1e1e1e' }]} />
          )}

          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.contentContainer}>
          <Text style={styles.title}>{course.title}</Text>

          <View style={styles.chipRow}>
            <View style={styles.chip}>
              <Ionicons name="cellular-outline" size={14} color="#107C10" />
              <Text style={styles.chipText}>{course.level_label}</Text>
            </View>
            <View style={styles.chip}>
              <Ionicons name="time-outline" size={14} color="#107C10" />
              <Text style={styles.chipText}>
                {course.hours} Hour{course.hours !== 1 ? 's' : ''}
              </Text>
            </View>
            <View style={styles.chip}>
              <Ionicons name="star" size={14} color="#FFD700" />
              <Text style={styles.chipText}>
                {course.rating} ({course.reviews})
              </Text>
            </View>
            {syncing && (
              <View style={styles.chip}>
                <ActivityIndicator size="small" color="#107C10" />
                <Text style={styles.chipText}>Syncing</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={styles.saveOfflineButton}
            onPress={handleToggleSaveOffline}
            disabled={savingOffline}
            activeOpacity={0.75}
          >
            <Text style={styles.saveOfflineButtonText}>
              {savingOffline
                ? offlineStatus || 'Saving for offline...'
                : savedOffline
                ? 'Saved for offline (Remove)'
                : 'Save for offline'}
            </Text>
          </TouchableOpacity>

          {/* Tabs: Overview | Curriculum */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[
                styles.tabButton,
                activeTab === 'overview' && styles.activeTabButton,
              ]}
              onPress={() => setActiveTab('overview')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'overview' && styles.activeTabText,
                ]}
              >
                Overview
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabButton,
                activeTab === 'curriculum' && styles.activeTabButton,
              ]}
              onPress={() => setActiveTab('curriculum')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'curriculum' && styles.activeTabText,
                ]}
              >
                Curriculum
              </Text>
            </TouchableOpacity>
          </View>

          {activeTab === 'overview' ? (
            <>
              <Text style={styles.sectionHeading}>About this course</Text>
              <Text style={styles.summary}>
                {course.description || course.summary}
              </Text>

              <Text style={styles.sectionHeading}>Who this course is for</Text>
              <View style={styles.audienceGrid}>
                <View style={styles.audienceCard}>
                  <View style={styles.audienceIconBox}>
                    <Ionicons name="person" size={18} color="#107C10" />
                  </View>
                  <Text style={styles.audienceLabel} numberOfLines={2}>
                    Smallholder farmers
                  </Text>
                </View>

                <View style={styles.audienceCard}>
                  <View style={styles.audienceIconBox}>
                    <Ionicons name="people" size={18} color="#107C10" />
                  </View>
                  <Text style={styles.audienceLabel} numberOfLines={2}>
                    Farmer groups &amp; cooperatives
                  </Text>
                </View>

                <View style={styles.audienceCard}>
                  <View style={styles.audienceIconBox}>
                    <Ionicons name="clipboard" size={18} color="#107C10" />
                  </View>
                  <Text style={styles.audienceLabel} numberOfLines={2}>
                    Extension officers
                  </Text>
                </View>

                <View style={styles.audienceCard}>
                  <View style={styles.audienceIconBox}>
                    <Ionicons name="briefcase" size={18} color="#107C10" />
                  </View>
                  <Text style={styles.audienceLabel} numberOfLines={2}>
                    Agripreneurs
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.curriculumContainer}>
              <View style={styles.curriculumHeaderRow}>
                <Text style={styles.sectionHeading}>Course curriculum</Text>
                <Text style={styles.curriculumMetaText}>
                  {modules.length > 0
                    ? `${modules.length} module${modules.length !== 1 ? 's' : ''} · ${totalHours} hr${totalHours !== 1 ? 's' : ''}`
                    : `${course.lessons} lesson${course.lessons !== 1 ? 's' : ''}`}
                </Text>
              </View>

              {modules.length > 0 ? (
                <View style={styles.moduleList}>
                  {modules.map((mod, idx) => {
                    const isOpen = openModuleIdx === idx;
                    const modMinutes = mod.lessons.reduce(
                      (sum, l) => sum + (Number(l.minutes) || 0),
                      0
                    );
                    const modHours = Math.round((modMinutes / 60) * 10) / 10;

                    return (
                      <View key={String(mod.id)} style={styles.moduleCard}>
                        <TouchableOpacity
                          style={styles.moduleHeader}
                          onPress={() => setOpenModuleIdx(isOpen ? -1 : idx)}
                          activeOpacity={0.75}
                        >
                          <Ionicons
                            name={isOpen ? 'chevron-down' : 'chevron-forward'}
                            size={18}
                            color="#e0e0e0"
                          />
                          <View style={styles.moduleTitleWrap}>
                            <Text style={styles.moduleTitle}>{mod.title}</Text>
                            <Text style={styles.moduleSubtitle}>
                              {mod.lessons.length} lesson
                              {mod.lessons.length !== 1 ? 's' : ''}
                              {modMinutes > 0
                                ? ` · ${modHours} hr${modHours !== 1 ? 's' : ''}`
                                : ''}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {isOpen && (
                          <View style={styles.lessonList}>
                            {mod.lessons.map((lesson, lIdx) => (
                              <TouchableOpacity
                                key={String(lesson.id ?? `${idx}-${lIdx}`)}
                                style={styles.lessonRow}
                                onPress={() => handleLessonPress(lesson)}
                                activeOpacity={0.75}
                              >
                                <Ionicons
                                  name={getLessonIconName(lesson.type)}
                                  size={20}
                                  color={
                                    lesson.type === 'video'
                                      ? '#107C10'
                                      : '#a0a0a0'
                                  }
                                />
                                <View style={styles.lessonInfo}>
                                  <Text
                                    style={styles.lessonTitle}
                                    numberOfLines={2}
                                  >
                                    {lesson.title}
                                  </Text>
                                  <View style={styles.lessonTagsRow}>
                                    {lesson.type && (
                                      <Text style={styles.lessonTypeTag}>
                                        {lesson.type.toUpperCase()}
                                      </Text>
                                    )}
                                    {lesson.preview && (
                                      <Text style={styles.previewBadge}>
                                        Preview
                                      </Text>
                                    )}
                                  </View>
                                </View>
                                {typeof lesson.minutes === 'number' &&
                                  lesson.minutes > 0 && (
                                    <Text style={styles.lessonMinutes}>
                                      {lesson.minutes} min
                                    </Text>
                                  )}
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.curriculumBox}>
                  <Ionicons name="book-outline" size={24} color="#888" />
                  <Text style={styles.curriculumText}>
                    This course contains {course.lessons} lesson
                    {course.lessons !== 1 ? 's' : ''}. Module and file/video
                    items will appear here as soon as the API returns curriculum
                    modules.
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.startButton}
          onPress={handleStartLearning}
          activeOpacity={0.8}
        >
          <Text style={styles.startButtonText}>Start Learning</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  centerContainer: {
    flex: 1,
    backgroundColor: '#121212',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: { paddingBottom: 100 },
  heroContainer: { width: '100%', height: 300, position: 'relative' },
  heroImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 40,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 20,
  },
  contentContainer: { padding: 20 },
  title: { color: '#fff', fontSize: 28, fontWeight: 'bold', marginBottom: 16 },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
  },
  chipText: { color: '#e0e0e0', fontSize: 12, fontWeight: '600' },
  saveOfflineButton: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 18,
  },
  saveOfflineButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  tabRow: { flexDirection: 'row', marginBottom: 20, gap: 24 },
  tabButton: {
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabButton: { borderBottomColor: '#fff' },
  tabText: { color: '#888', fontSize: 16, fontWeight: '600' },
  activeTabText: { color: '#fff', fontWeight: 'bold' },
  sectionHeading: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
    marginTop: 6,
  },
  summary: { color: '#a0a0a0', fontSize: 15, lineHeight: 24, marginBottom: 24 },
  audienceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 24,
  },
  audienceCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#2c2c2c',
  },
  audienceIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  audienceLabel: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '600' },
  curriculumContainer: { marginBottom: 16 },
  curriculumHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 12,
  },
  curriculumMetaText: { color: '#888', fontSize: 13, fontWeight: '600' },
  moduleList: { gap: 12 },
  moduleCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2c2c2c',
    overflow: 'hidden',
  },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  moduleTitleWrap: { flex: 1 },
  moduleTitle: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  moduleSubtitle: { color: '#888', fontSize: 12, marginTop: 2 },
  lessonList: { borderTopWidth: 1, borderTopColor: '#2c2c2c' },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
    gap: 10,
  },
  lessonInfo: { flex: 1 },
  lessonTitle: { color: '#e0e0e0', fontSize: 14, fontWeight: '500' },
  lessonTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  lessonTypeTag: {
    color: '#888',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  previewBadge: { color: '#107C10', fontSize: 11, fontWeight: '700' },
  lessonMinutes: { color: '#888', fontSize: 12, fontWeight: '600' },
  curriculumBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  curriculumText: { color: '#a0a0a0', fontSize: 14, flex: 1, lineHeight: 20 },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#121212',
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  startButton: {
    backgroundColor: '#107C10',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  startButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  errorText: { color: '#ff4d4d', fontSize: 18, marginBottom: 20 },
  backButtonError: {
    backgroundColor: '#333',
    padding: 12,
    borderRadius: 8,
  },
  backButtonErrorText: { color: '#fff', fontWeight: 'bold' },
});