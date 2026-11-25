import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DETAILED_COURSES } from '../../../../../Data/detailedcourses';
import { API_ORIGIN, api, endpoints } from '../../../../api/client';

interface LessonResourceItem {
  id?: string | number;
  title?: string;
  name?: string;
  provider?: string;
  author?: string;
  url?: string;
  file_url?: string;
  download_url?: string;
  file?: string;
  kind?: 'ebook' | 'tool' | 'file';
}

interface LessonDetail {
  id?: string | number;
  slug?: string;
  title?: string;
  type?: string;
  minutes?: number;
  duration?: string | number;
  level?: string;
  difficulty?: string;
  language?: string;
  languages?: string;
  category?: string;
  course_title?: string;
  description?: string;
  content?: string;
  body?: string;
  completed?: boolean;
  resources?: LessonResourceItem[];
  extension_materials?: LessonResourceItem[];
  ebooks?: LessonResourceItem[];
  digital_tools?: LessonResourceItem[];
  tools?: LessonResourceItem[];
  video_resource_file?: string | { url?: string; file?: string };
  resource_file?: string | { url?: string; file?: string };
  video_url?: string;
  stream_url?: string;
  file_url?: string;
  pdf_url?: string;
  download_url?: string;
  resource_url?: string;
  file?: string;
  url?: string;
}

interface OutlineLessonItem {
  id: string;
  slug?: string;
  title: string;
  minutes?: number;
  completed?: boolean;
  type?: string;
  mediaUrl?: string;
}

interface OutlineSection {
  id: string;
  title: string;
  lessons: OutlineLessonItem[];
}

interface ProgressRecord {
  id?: string;
  course_slug: string;
  course_title?: string;
  completed_count?: number;
  total_count?: number;
  percent?: number;
  last_lesson_id?: string | null;
  last_lesson_slug?: string | null;
}

const DEFAULT_TOOLS: Required<Pick<LessonResourceItem, 'id' | 'title' | 'provider' | 'url'>>[] = [
  {
    id: 'kalro-selector',
    title: 'KALRO Selector',
    provider: 'KALRO',
    url: API_ORIGIN,
  },
  {
    id: 'kalro-timps',
    title: 'KALRO TIMPs',
    provider: 'KALRO',
    url: API_ORIGIN,
  },
];

function normalizeMediaUrl(value: any): string {
  if (typeof value !== 'string' || !value.trim()) return '';
  const url = value.trim();
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${API_ORIGIN}${url}`;
  return url;
}

function extractUrl(item: any): string {
  if (!item || typeof item !== 'object') return '';
  const data = item.lesson ?? item;

  const candidates = [
    data.video_resource_file,
    data.resource_file,
    data.video_url,
    data.stream_url,
    data.file_url,
    data.pdf_url,
    data.download_url,
    data.resource_url,
    data.file,
    data.url,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return normalizeMediaUrl(candidate);
    }
    if (candidate && typeof candidate === 'object') {
      const nested =
        candidate.url || candidate.file_url || candidate.file || candidate.uri;
      const normalized = normalizeMediaUrl(nested);
      if (normalized) return normalized;
    }
  }
  return '';
}

function parseMinutes(lesson: any): number | undefined {
  if (typeof lesson?.minutes === 'number' && lesson.minutes > 0) {
    return lesson.minutes;
  }
  if (typeof lesson?.duration === 'number' && lesson.duration > 0) {
    return lesson.duration;
  }
  if (typeof lesson?.duration === 'string') {
    const match = lesson.duration.match(/(\d+)/);
    if (match) return Number(match[1]);
  }
  return undefined;
}

function buildCourseOutline(
  courseSlug: string,
  currentLessonId: string,
  currentLessonTitle?: string
): OutlineSection[] {
  const list = Array.isArray(DETAILED_COURSES) ? DETAILED_COURSES : [];
  const course: any = list.find(
    (c: any) => String(c?.slug || '').toLowerCase() === courseSlug.toLowerCase()
  );

  const rawGroups =
    course?.modules || course?.sections || course?.curriculum || course?.chapters;

  if (Array.isArray(rawGroups) && rawGroups.length > 0) {
    return rawGroups.map((grp: any, gIdx: number) => {
      const rawLessons = Array.isArray(grp?.lessons)
        ? grp.lessons
        : Array.isArray(grp?.items)
        ? grp.items
        : [];
      return {
        id: String(grp?.id ?? grp?.slug ?? `section-${gIdx}`),
        title: String(grp?.title || grp?.name || `Module ${gIdx + 1}`),
        lessons: rawLessons.map((l: any, lIdx: number) => ({
          id: String(l?.id ?? l?.slug ?? `${gIdx}-${lIdx}`),
          slug: l?.slug ? String(l.slug) : undefined,
          title: String(l?.title || l?.name || `Lesson ${lIdx + 1}`),
          minutes: parseMinutes(l),
          completed: Boolean(l?.completed),
          type: l?.type,
          mediaUrl: extractUrl(l),
        })),
      };
    });
  }

  if (Array.isArray(course?.lessons) && course.lessons.length > 0) {
    return [
      {
        id: `${courseSlug}-outline`,
        title: course?.title || 'Course Lessons',
        lessons: course.lessons.map((l: any, idx: number) => ({
          id: String(l?.id ?? l?.slug ?? `lesson-${idx}`),
          slug: l?.slug ? String(l.slug) : undefined,
          title: String(l?.title || l?.name || `Lesson ${idx + 1}`),
          minutes: parseMinutes(l),
          completed: Boolean(l?.completed),
          type: l?.type,
          mediaUrl: extractUrl(l),
        })),
      },
    ];
  }

  return [
    {
      id: `${courseSlug}-default`,
      title: course?.title || 'Course Outline',
      lessons: [
        {
          id: currentLessonId || '1',
          title: currentLessonTitle || 'Current Lesson',
          completed: false,
        },
      ],
    },
  ];
}

function findMatchingProgressRecord(
  payload: any,
  courseSlug: string
): ProgressRecord | null {
  const results = Array.isArray(payload?.results)
    ? payload.results
    : Array.isArray(payload)
    ? payload
    : [];

  return (
    results.find(
      (item: any) =>
        String(item?.course_slug || '').toLowerCase() === courseSlug.toLowerCase()
    ) || null
  );
}

function isAuthError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase();
  return (
    err?.status === 401 ||
    err?.status === 403 ||
    msg.includes('(401)') ||
    msg.includes('token_not_valid') ||
    msg.includes('token is expired')
  );
}

function LessonVideoPlayer({ uri, title }: { uri: string; title: string }) {
  const player = useVideoPlayer({ uri, metadata: { title } }, (instance) => {
    instance.loop = false;
  });

  useEffect(() => {
    if (!uri) return;
    player.replaceAsync({ uri, metadata: { title } }).catch((error) => {
      console.warn('Video playback error:', error);
    });
  }, [player, uri, title]);

  return (
    <View style={styles.videoWrapper}>
      <VideoView
        style={styles.videoView}
        player={player}
        nativeControls
        allowsFullscreen
        allowsPictureInPicture
      />
    </View>
  );
}

export default function LessonScreen() {
  const { slug, lessonId, title, type, mediaUrl } = useLocalSearchParams<{
    slug: string;
    lessonId: string;
    title?: string;
    type?: string;
    mediaUrl?: string;
  }>();

  const courseSlug = Array.isArray(slug) ? slug[0] : slug || '';
  const resolvedLessonId = Array.isArray(lessonId) ? lessonId[0] : lessonId || '';

  const [username, setUsername] = useState('');
  const [lesson, setLesson] = useState<LessonDetail>({
    id: resolvedLessonId,
    title: title || 'Lesson',
    type: type || 'text',
  });

  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [progressRecord, setProgressRecord] = useState<ProgressRecord | null>(null);
  const [savingProgress, setSavingProgress] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [actionError, setActionError] = useState('');

  const matchedCourse: any = useMemo(() => {
    const list = Array.isArray(DETAILED_COURSES) ? DETAILED_COURSES : [];
    return list.find(
      (c: any) => String(c?.slug || '').toLowerCase() === courseSlug.toLowerCase()
    );
  }, [courseSlug]);

  const outlineSections = useMemo(
    () => buildCourseOutline(courseSlug, resolvedLessonId, lesson.title || title),
    [courseSlug, resolvedLessonId, lesson.title, title]
  );

  const flatLessons = useMemo(() => {
    const items: OutlineLessonItem[] = [];
    for (const sec of outlineSections) {
      for (const item of sec.lessons) {
        items.push({
          ...item,
          completed: Boolean(item.completed || completedIds[String(item.id)]),
        });
      }
    }
    return items;
  }, [outlineSections, completedIds]);

  const currentLessonIndex = useMemo(
    () =>
      flatLessons.findIndex((item) => String(item.id) === String(resolvedLessonId)),
    [flatLessons, resolvedLessonId]
  );

  const previousLesson =
    currentLessonIndex > 0 ? flatLessons[currentLessonIndex - 1] : null;
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < flatLessons.length - 1
      ? flatLessons[currentLessonIndex + 1]
      : null;

  const isCurrentCompleted = Boolean(
    lesson.completed || completedIds[String(resolvedLessonId)]
  );

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (outlineSections.length === 0) return;
    setExpandedSections((prev) => {
      const next = { ...prev };
      let hasActiveSection = false;
      outlineSections.forEach((sec, idx) => {
        const containsCurrent = sec.lessons.some(
          (l) => String(l.id) === String(resolvedLessonId)
        );
        if (containsCurrent) {
          next[sec.id] = true;
          hasActiveSection = true;
        } else if (next[sec.id] === undefined) {
          next[sec.id] = idx === 0;
        }
      });
      if (!hasActiveSection && outlineSections[0]) {
        next[outlineSections[0].id] = true;
      }
      return next;
    });
  }, [outlineSections, resolvedLessonId]);

  const { totalLessonsCount, completedLessonsCount, completionPercent } = useMemo(() => {
    const outlineTotal = flatLessons.length;
    const total =
      typeof progressRecord?.total_count === 'number' && progressRecord.total_count > 0
        ? progressRecord.total_count
        : outlineTotal;

    const localCompletedCount = flatLessons.filter((item) => item.completed).length;
    const completed =
      typeof progressRecord?.completed_count === 'number'
        ? progressRecord.completed_count
        : localCompletedCount;

    const pct =
      typeof progressRecord?.percent === 'number'
        ? progressRecord.percent
        : total > 0
        ? Math.round((completed / total) * 100)
        : 0;

    return {
      totalLessonsCount: total,
      completedLessonsCount: completed,
      completionPercent: pct,
    };
  }, [flatLessons, progressRecord]);

  const extensionMaterials = useMemo(() => {
    const combined = [
      ...(Array.isArray(lesson.extension_materials) ? lesson.extension_materials : []),
      ...(Array.isArray(lesson.ebooks) ? lesson.ebooks : []),
      ...(Array.isArray(lesson.resources)
        ? lesson.resources.filter((r) => r.kind !== 'tool')
        : []),
    ];

    return combined.map((item, idx) => ({
      id: String(item.id ?? `ext-${idx}`),
      title: String(
        item.title ||
          item.name ||
          'Inventory of Climate Smart Agriculture Technologies, Innovations and Management Practices (TIMPs) for Beef Value Chain'
      ),
      provider: String(item.provider || item.author || 'KALRO'),
      url: extractUrl(item),
    }));
  }, [lesson]);

  const digitalTools = useMemo(() => {
    const rawTools = [
      ...(Array.isArray(lesson.digital_tools) ? lesson.digital_tools : []),
      ...(Array.isArray(lesson.tools) ? lesson.tools : []),
      ...(Array.isArray(lesson.resources)
        ? lesson.resources.filter((r) => r.kind === 'tool')
        : []),
    ];

    if (rawTools.length > 0) {
      return rawTools.map((tool, idx) => ({
        id: String(tool.id ?? `tool-${idx}`),
        title: String(tool.title || tool.name || `KALRO Tool ${idx + 1}`),
        provider: String(tool.provider || 'KALRO'),
        url: extractUrl(tool) || API_ORIGIN,
      }));
    }

    return DEFAULT_TOOLS;
  }, [lesson]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  const navigateToLesson = (item: OutlineLessonItem) => {
    if (String(item.id) === String(resolvedLessonId)) return;
    router.replace({
      pathname: '/course/[slug]/lesson/[lessonId]',
      params: {
        slug: courseSlug,
        lessonId: String(item.id),
        title: item.title,
        type: item.type,
        mediaUrl: item.mediaUrl,
      },
    });
  };

  const fetchProgressListSafely = async (signal?: AbortSignal) => {
    const progressListPath =
      typeof endpoints?.progress?.list === 'string'
        ? endpoints.progress.list
        : '/api/v1/progress/';
    try {
      return await api.get<any>(progressListPath, signal ? { signal } : undefined);
    } catch {
      return null;
    }
  };

  const callToggleEndpoint = async (
    targetId: string,
    completed: boolean
  ) => {
    const togglePath =
      typeof endpoints?.lessons?.toggle === 'function'
        ? endpoints.lessons.toggle(targetId)
        : `/api/v1/progress/lessons/${encodeURIComponent(String(targetId))}/toggle/`;

    try {
      return await api.post<any>(togglePath, { completed });
    } catch (err: any) {
      if (isAuthError(err)) throw err;

      const fallbackPath = completed
        ? typeof endpoints?.lessons?.complete === 'function'
          ? endpoints.lessons.complete(targetId)
          : `/api/v1/progress/lessons/${encodeURIComponent(String(targetId))}/complete/`
        : typeof endpoints?.lessons?.uncomplete === 'function'
        ? endpoints.lessons.uncomplete(targetId)
        : `/api/v1/progress/lessons/${encodeURIComponent(String(targetId))}/uncomplete/`;

      return await api.post<any>(fallbackPath, { completed });
    }
  };

  const writeLessonProgress = async (
    targetLessonId: string,
    completed: boolean,
    optimisticCompletedCount: number,
    totalCount: number
  ) => {
    if (!courseSlug || !targetLessonId) return;
    setActionError('');
    setSavingProgress(true);

    const apiLessonId =
      lesson.id !== undefined && lesson.id !== null
        ? String(lesson.id)
        : String(targetLessonId);

    try {
      await callToggleEndpoint(apiLessonId, completed);

      const listPayload = await fetchProgressListSafely();
      const matched = findMatchingProgressRecord(listPayload, courseSlug);

      if (matched) {
        setProgressRecord(matched);
      } else {
        const safeTotal =
          typeof progressRecord?.total_count === 'number' && progressRecord.total_count > 0
            ? progressRecord.total_count
            : totalCount;
        const safeCompleted = Math.max(0, optimisticCompletedCount);
        const safePercent =
          safeTotal > 0 ? Math.min(100, Math.round((safeCompleted / safeTotal) * 100)) : 0;

        setProgressRecord((prev) => ({
          ...(prev || { course_slug: courseSlug }),
          course_slug: courseSlug,
          completed_count: safeCompleted,
          total_count: safeTotal,
          percent: safePercent,
          last_lesson_id: apiLessonId,
          last_lesson_slug: lesson.slug ?? prev?.last_lesson_slug ?? null,
        }));
      }
    } catch (err: any) {
      if (isAuthError(err)) {
        setActionError('Session expired. Sign in again to save progress.');
      } else {
        setActionError(err?.message || 'Failed to sync progress.');
      }
    } finally {
      setSavingProgress(false);
    }
  };

  const handleToggleComplete = () => {
    if (!resolvedLessonId || savingProgress) return;
    const nextCompleted = !isCurrentCompleted;
    const key = String(resolvedLessonId);

    const nextMap: Record<string, boolean> = {
      ...completedIds,
      [key]: nextCompleted,
    };
    if (lesson.id !== undefined && lesson.id !== null) {
      nextMap[String(lesson.id)] = nextCompleted;
    }

    const total = Math.max(
      flatLessons.length,
      typeof progressRecord?.total_count === 'number' ? progressRecord.total_count : 0
    );
    const baseCompleted =
      typeof progressRecord?.completed_count === 'number'
        ? progressRecord.completed_count
        : flatLessons.filter((item) => item.completed).length;
    const delta = nextCompleted ? 1 : -1;
    const nextCompletedCount = Math.max(
      0,
      total > 0 ? Math.min(total, baseCompleted + delta) : baseCompleted + delta
    );

    setCompletedIds(nextMap);
    setLesson((prev) => ({
      ...prev,
      completed: nextCompleted,
    }));

    void writeLessonProgress(key, nextCompleted, nextCompletedCount, total).catch(() => {
      setActionError('Failed to sync progress.');
    });
  };

  const handleBackToCourse = () => {
    if (courseSlug) {
      router.replace({
        pathname: '/course/[slug]',
        params: { slug: courseSlug },
      });
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function fetchLesson() {
      if (!courseSlug || !resolvedLessonId) {
        setFetchError('Course slug or lesson ID is missing.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setFetchError('');

      try {
        const storedName = await SecureStore.getItemAsync('userName').catch(() => null);
        if (!active) return;
        if (storedName) setUsername(storedName);

        const [lessonPayload, progressListPayload] = await Promise.all([
          api.lessons.detail(courseSlug, resolvedLessonId, controller.signal),
          fetchProgressListSafely(controller.signal),
        ]);
        if (!active) return;

        const liveLesson: LessonDetail = lessonPayload?.lesson ?? lessonPayload;
        if (!liveLesson || typeof liveLesson !== 'object') {
          throw new Error('The API returned an invalid lesson.');
        }

        setLesson((prev) => ({
          ...prev,
          ...liveLesson,
          title: liveLesson.title || prev.title || 'Lesson',
          type: liveLesson.type || prev.type || 'text',
        }));

        if (typeof liveLesson.completed === 'boolean') {
          setCompletedIds((prev) => ({
            ...prev,
            [String(resolvedLessonId)]: Boolean(liveLesson.completed),
            ...(liveLesson.id !== undefined && liveLesson.id !== null
              ? { [String(liveLesson.id)]: Boolean(liveLesson.completed) }
              : {}),
          }));
        }

        const matchedProgress = findMatchingProgressRecord(
          progressListPayload,
          courseSlug
        );
        if (matchedProgress && active) {
          setProgressRecord(matchedProgress);
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
        if (active) {
          if (isAuthError(error)) {
            setFetchError('Session expired. Please sign in again.');
          } else {
            setFetchError(error?.message || 'Failed to load lesson.');
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchLesson().catch(() => {
      if (active) {
        setFetchError('Failed to load lesson.');
        setLoading(false);
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [courseSlug, resolvedLessonId]);

  const resolvedMediaUrl = extractUrl(lesson) || normalizeMediaUrl(mediaUrl);
  const normalizedType = (lesson.type || 'text').toLowerCase();
  const isVideo =
    normalizedType === 'video' ||
    /\.(mp4|m3u8|mov|m4v|webm)(\?|#|$)/i.test(resolvedMediaUrl);
  const isResource = normalizedType === 'resource' || normalizedType === 'pdf';

  const handleOpenExternalUrl = async (targetUrl?: string, fallbackError?: string) => {
    setActionError('');
    const finalUrl = normalizeMediaUrl(targetUrl) || resolvedMediaUrl;
    if (!finalUrl) {
      setActionError(fallbackError || 'No file or resource URL is available.');
      return;
    }
    try {
      const supported = await Linking.canOpenURL(finalUrl);
      if (!supported) {
        setActionError('Cannot open this link on this device.');
        return;
      }
      await Linking.openURL(finalUrl);
    } catch {
      setActionError('Failed to open the link.');
    }
  };

  const categoryLabel = String(
    lesson.category || matchedCourse?.category || matchedCourse?.title || 'COURSE LESSON'
  ).toUpperCase();
  const levelLabel = String(lesson.level || lesson.difficulty || 'Beginner');
  const languageLabel = String(lesson.language || lesson.languages || 'English · Kiswahili');
  const lessonMinutes = parseMinutes(lesson);
  const aboutText = lesson.body || lesson.content || lesson.description || '';
  const activeEndpointPath =
    courseSlug && resolvedLessonId
      ? endpoints.lessons.detail(courseSlug, resolvedLessonId)
      : '';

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
            {lesson.title || 'Lesson'}
          </Text>
          <Text style={styles.topSubtitle} numberOfLines={1}>
            {categoryLabel} · {username || 'Signed in'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* VIDEO AT THE TOP */}
        {!loading && !fetchError && isVideo && (
          <View style={styles.block}>
            {resolvedMediaUrl ? (
              <LessonVideoPlayer
                uri={resolvedMediaUrl}
                title={lesson.title || 'Lesson Video'}
              />
            ) : (
              <Text style={styles.mutedText}>No video URL returned.</Text>
            )}
          </View>
        )}

        {/* LESSON INFO PILLS */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>About this lesson</Text>
          <View style={styles.pillRow}>
            {typeof lessonMinutes === 'number' && lessonMinutes > 0 && (
              <View style={styles.pill}>
                <Ionicons name="time-outline" size={14} color="#fff" />
                <Text style={styles.pillText}>{lessonMinutes} min</Text>
              </View>
            )}
            <View style={styles.pill}>
              <Ionicons name="bar-chart-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>{levelLabel}</Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="globe-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>{languageLabel}</Text>
            </View>
            <TouchableOpacity
              style={[styles.pill, isCurrentCompleted && styles.pillActive]}
              onPress={handleToggleComplete}
              disabled={savingProgress}
              activeOpacity={0.75}
            >
              <Ionicons
                name={isCurrentCompleted ? 'checkmark-circle' : 'ellipse-outline'}
                size={14}
                color={isCurrentCompleted ? '#4cd964' : '#fff'}
              />
              <Text style={styles.pillText}>
                {savingProgress
                  ? 'Saving...'
                  : isCurrentCompleted
                  ? 'Completed'
                  : 'Mark complete'}
              </Text>
            </TouchableOpacity>
          </View>

          {aboutText ? (
            <Text style={styles.bodyText}>{aboutText}</Text>
          ) : null}
          {activeEndpointPath ? (
            <Text style={styles.mutedText}>{activeEndpointPath}</Text>
          ) : null}
        </View>

        {loading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.mutedText}>Loading...</Text>
          </View>
        )}

        {!loading && fetchError !== '' && (
          <Text style={styles.errorText}>{fetchError}</Text>
        )}

        {/* DIRECT FILE / PDF */}
        {!loading && !fetchError && isResource && (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>File</Text>
            <TouchableOpacity
              style={styles.pill}
              onPress={() =>
                handleOpenExternalUrl(
                  resolvedMediaUrl,
                  'No file URL returned by the API.'
                )
              }
              activeOpacity={0.75}
            >
              <Ionicons name="document-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>Open file</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* LESSON RESOURCES */}
        {!loading && !fetchError && (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Extension materials</Text>
            <View style={styles.pillRow}>
              {extensionMaterials.length > 0 ? (
                extensionMaterials.map((mat) => (
                  <TouchableOpacity
                    key={mat.id}
                    style={styles.pill}
                    onPress={() =>
                      handleOpenExternalUrl(
                        mat.url,
                        'No download link available for this material.'
                      )
                    }
                    activeOpacity={0.75}
                  >
                    <Ionicons name="download-outline" size={14} color="#fff" />
                    <Text style={styles.pillText} numberOfLines={1}>
                      {mat.title}
                    </Text>
                  </TouchableOpacity>
                ))
              ) : (
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() =>
                    handleOpenExternalUrl(
                      resolvedMediaUrl,
                      'No downloadable file URL attached to this lesson.'
                    )
                  }
                  activeOpacity={0.75}
                >
                  <Ionicons name="download-outline" size={14} color="#fff" />
                  <Text style={styles.pillText}>
                    TIMPs for Beef Value Chain
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <Text style={[styles.blockTitle, styles.subBlockTitle]}>
              KALRO digital tools
            </Text>
            <View style={styles.pillRow}>
              {digitalTools.map((tool) => (
                <TouchableOpacity
                  key={tool.id}
                  style={styles.pill}
                  onPress={() =>
                    handleOpenExternalUrl(
                      tool.url,
                      'No tool URL configured.'
                    )
                  }
                  activeOpacity={0.75}
                >
                  <Ionicons name="open-outline" size={14} color="#fff" />
                  <Text style={styles.pillText}>{tool.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* PREVIOUS / NEXT & COMPLETE */}
        {!loading && !fetchError && (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Navigation</Text>
            <View style={styles.pillRow}>
              <TouchableOpacity
                style={[styles.pill, !previousLesson && styles.pillDisabled]}
                disabled={!previousLesson}
                onPress={() => previousLesson && navigateToLesson(previousLesson)}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-back" size={14} color="#fff" />
                <Text style={styles.pillText}>
                  {previousLesson ? previousLesson.title : 'Start'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.pill, !nextLesson && styles.pillDisabled]}
                disabled={!nextLesson}
                onPress={() => nextLesson && navigateToLesson(nextLesson)}
                activeOpacity={0.75}
              >
                <Text style={styles.pillText}>
                  {nextLesson ? nextLesson.title : 'End'}
                </Text>
                <Ionicons name="arrow-forward" size={14} color="#fff" />
              </TouchableOpacity>
            </View>

            <View style={[styles.pillRow, { marginTop: 10 }]}>
              <TouchableOpacity
                style={[styles.pill, isCurrentCompleted && styles.pillActive]}
                onPress={handleToggleComplete}
                disabled={savingProgress}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={isCurrentCompleted ? 'checkmark' : 'ellipse-outline'}
                  size={14}
                  color="#fff"
                />
                <Text style={styles.pillText}>
                  {savingProgress
                    ? 'Saving...'
                    : isCurrentCompleted
                    ? 'Completed'
                    : 'Mark lesson as complete'}
                </Text>
              </TouchableOpacity>

              <View style={styles.pill}>
                <Text style={styles.pillText}>
                  {completedLessonsCount}/{totalLessonsCount} ({completionPercent}%)
                </Text>
              </View>
            </View>
          </View>
        )}

        {actionError !== '' && (
          <Text style={styles.errorText}>{actionError}</Text>
        )}

        {/* COURSE OUTLINE */}
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Course outline</Text>
          <Text style={styles.mutedText}>
            {totalLessonsCount} lessons · {completedLessonsCount} complete ({completionPercent}%)
          </Text>

          {outlineSections.map((sec) => {
            const isExpanded = Boolean(expandedSections[sec.id]);
            const secCompleted = sec.lessons.filter(
              (l) => l.completed || completedIds[String(l.id)]
            ).length;

            return (
              <View key={sec.id} style={styles.sectionWrap}>
                <TouchableOpacity
                  style={styles.sectionToggle}
                  onPress={() => toggleSection(sec.id)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                    size={16}
                    color="#fff"
                  />
                  <Text style={styles.sectionHeading}>{sec.title}</Text>
                  <Text style={styles.sectionCount}>
                    {secCompleted}/{sec.lessons.length}
                  </Text>
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.pillRow}>
                    {sec.lessons.map((item) => {
                      const isActive =
                        String(item.id) === String(resolvedLessonId);
                      const isDone = Boolean(
                        item.completed || completedIds[String(item.id)]
                      );

                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={[
                            styles.pill,
                            isActive && styles.pillActive,
                          ]}
                          onPress={() => navigateToLesson(item)}
                          activeOpacity={0.75}
                        >
                          <Ionicons
                            name={isDone ? 'checkmark' : 'play-outline'}
                            size={14}
                            color="#fff"
                          />
                          <Text style={styles.pillText}>
                            {item.title}
                            {typeof item.minutes === 'number' && item.minutes > 0
                              ? ` · ${item.minutes}m`
                              : ''}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}

          <View style={[styles.pillRow, { marginTop: 14 }]}>
            <TouchableOpacity
              style={styles.pill}
              onPress={handleBackToCourse}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back" size={14} color="#fff" />
              <Text style={styles.pillText}>Back to course</Text>
            </TouchableOpacity>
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
  block: {
    gap: 10,
  },
  blockTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },
  subBlockTitle: {
    marginTop: 8,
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
  pillActive: {
    borderColor: '#4cd964',
    backgroundColor: '#1b2b1e',
  },
  pillDisabled: {
    opacity: 0.45,
  },
  pillText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  bodyText: {
    color: '#c7c7c7',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 2,
  },
  mutedText: {
    color: '#9e9e9e',
    fontSize: 13,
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
  videoWrapper: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    borderRadius: 10,
    overflow: 'hidden',
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  sectionWrap: {
    marginTop: 6,
    gap: 10,
  },
  sectionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  sectionHeading: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  sectionCount: {
    color: '#9e9e9e',
    fontSize: 12,
    fontWeight: '600',
  },
});