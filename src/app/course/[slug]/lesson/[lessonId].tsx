import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';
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

interface LessonDetail {
  id?: string | number;
  slug?: string;
  title?: string;
  type?: string;
  minutes?: number;
  description?: string;
  content?: string;
  body?: string;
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

const API_BASE = 'https://mkulima.kalro.org/api/v1';
const MEDIA_BASE = 'https://mkulima.kalro.org';

function getLessonEndpoint(courseSlug: string, lessonId: string) {
  return `${API_BASE}/courses/${encodeURIComponent(
    courseSlug
  )}/lessons/${encodeURIComponent(lessonId)}/`;
}

function normalizeMediaUrl(value: any): string {
  if (typeof value !== 'string' || !value.trim()) return '';

  const url = value.trim();

  if (url.startsWith('//')) {
    return `https:${url}`;
  }

  if (url.startsWith('/')) {
    return `${MEDIA_BASE}${url}`;
  }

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
        candidate.url ||
        candidate.file_url ||
        candidate.file ||
        candidate.uri;

      const normalized = normalizeMediaUrl(nested);
      if (normalized) return normalized;
    }
  }

  return '';
}

function LessonVideoPlayer({
  uri,
  title,
}: {
  uri: string;
  title: string;
}) {
  const player = useVideoPlayer(
    {
      uri,
      metadata: { title },
    },
    (instance) => {
      instance.loop = false;
    }
  );

  useEffect(() => {
    if (!uri) return;

    player.replaceAsync({
      uri,
      metadata: { title },
    }).catch((error) => {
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
  // These parameters come from CourseDetailScreen.
  const { slug, lessonId, title, type, mediaUrl } =
    useLocalSearchParams<{
      slug: string;
      lessonId: string;
      title?: string;
      type?: string;
      mediaUrl?: string;
    }>();

  const courseSlug = Array.isArray(slug) ? slug[0] : slug || '';
  const resolvedLessonId = Array.isArray(lessonId)
    ? lessonId[0]
    : lessonId || '';

  const [username, setUsername] = useState('');
  const [lesson, setLesson] = useState<LessonDetail>({
    id: resolvedLessonId,
    title: title || 'Lesson',
    type: type || 'text',
  });

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [actionError, setActionError] = useState('');

  const lessonEndpoint =
    courseSlug && resolvedLessonId
      ? getLessonEndpoint(courseSlug, resolvedLessonId)
      : '';

  // Fetch the actual lesson using the saved authentication token.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function fetchLiveLesson() {
      if (!lessonEndpoint) {
        setFetchError('Course slug or lesson ID is missing.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setFetchError('');

      try {
        const [token, storedName] = await Promise.all([
          SecureStore.getItemAsync('userToken'),
          SecureStore.getItemAsync('userName'),
        ]);
        console.log('Stored token present:', Boolean(token), 'userName:', storedName);

        if (!active) return;

        if (storedName) {
          setUsername(storedName);
        }

        const headers: Record<string, string> = {
          Accept: 'application/json',
        };

        if (token) {
          headers.Authorization =
            token.startsWith('Bearer ') ||
            token.startsWith('Token ')
              ? token
              : `Bearer ${token}`;
        }

        // Retrieve the username if it was not saved at login.
        if (token && !storedName) {
          const meResponse = await fetch(`${API_BASE}/auth/me/`, {
            method: 'GET',
            headers,
            signal: controller.signal,
          });

          if (meResponse.ok && active) {
            const meData = await meResponse.json();

            const name =
              meData?.username ||
              meData?.name ||
              meData?.full_name ||
              meData?.email ||
              '';

            if (name) {
              setUsername(String(name));
              await SecureStore.setItemAsync(
                'userName',
                String(name)
              );
            }
          }
        }

        // This is the primary lesson request.
        const response = await fetch(lessonEndpoint, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorText = await response.text();

          throw new Error(
            `Lesson request failed (${response.status}): ${errorText}`
          );
        }

        const payload = await response.json();

        if (!active) return;

        // Supports both { lesson: {...} } and direct lesson responses.
        const liveLesson: LessonDetail =
          payload?.lesson ?? payload;

        if (!liveLesson || typeof liveLesson !== 'object') {
          throw new Error('The API returned an invalid lesson.');
        }

        // API data overrides the information passed by navigation.
        setLesson((previous) => ({
          ...previous,
          ...liveLesson,
          title: liveLesson.title || previous.title || 'Lesson',
          type: liveLesson.type || previous.type || 'text',
        }));

        console.log('LESSON API RESPONSE:', payload);
        console.log('LESSON VIDEO URL:', extractUrl(payload));
      } catch (error: any) {
        if (error?.name === 'AbortError') return;

        console.error('Lesson retrieval error:', error);

        if (active) {
          setFetchError(
            error?.message || 'Unable to retrieve lesson content.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchLiveLesson();

    return () => {
      active = false;
      controller.abort();
    };
  }, [lessonEndpoint]);

  // Prefer the live API URL. Use the navigation URL only as fallback.
  const resolvedUrl =
    extractUrl(lesson) || normalizeMediaUrl(mediaUrl);

  const normalizedType = (lesson.type || 'text').toLowerCase();

  const isVideo =
    normalizedType === 'video' ||
    /\.(mp4|m3u8|mov|m4v|webm)(\?|#|$)/i.test(resolvedUrl);

  const isResource =
    normalizedType === 'resource' ||
    normalizedType === 'pdf';

  const handleOpenResource = async () => {
    setActionError('');

    if (!resolvedUrl) {
      setActionError(
        'No file or media URL was returned by the lesson API.'
      );
      return;
    }

    try {
      const supported = await Linking.canOpenURL(resolvedUrl);

      if (!supported) {
        setActionError('Cannot open this resource on this device.');
        return;
      }

      await Linking.openURL(resolvedUrl);
    } catch {
      setActionError('Failed to open the lesson resource.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* TOP BAR */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.75}
        >
          <Ionicons name="arrow-back" size={20} color="#fff" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.userBadge}>
          <Ionicons
            name="person-circle-outline"
            size={16}
            color="#107C10"
          />
          <Text style={styles.userBadgeText} numberOfLines={1}>
            {username || 'Signed in'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* LESSON INFORMATION */}
        <View style={styles.metaRow}>
          <View style={styles.typePill}>
            <Ionicons
              name={
                isVideo
                  ? 'play-circle-outline'
                  : isResource
                  ? 'cloud-download-outline'
                  : normalizedType === 'quiz'
                  ? 'help-circle-outline'
                  : 'document-text-outline'
              }
              size={15}
              color="#107C10"
            />

            <Text style={styles.typePillText}>
              {normalizedType.toUpperCase()}
            </Text>
          </View>

          {typeof lesson.minutes === 'number' &&
            lesson.minutes > 0 && (
              <Text style={styles.metaText}>
                {lesson.minutes} min
              </Text>
            )}
        </View>

        <Text style={styles.title}>
          {lesson.title || 'Lesson'}
        </Text>

        {/* LOADING */}
        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#107C10" />
            <Text style={styles.mutedText}>
              Loading lesson content...
            </Text>
          </View>
        )}

        {/* API ERROR */}
        {!loading && fetchError !== '' && (
          <View style={styles.errorBox}>
            <Ionicons
              name="warning-outline"
              size={18}
              color="#ff4d4d"
            />
            <Text style={styles.errorText}>{fetchError}</Text>
          </View>
        )}

        {/* VIDEO LESSON */}
        {!loading && !fetchError && isVideo && (
          <View style={styles.mediaCard}>
            {resolvedUrl ? (
              <LessonVideoPlayer
                uri={resolvedUrl}
                title={lesson.title || 'Lesson Video'}
              />
            ) : (
              <View style={styles.placeholderWrapper}>
                <Ionicons
                  name="videocam-outline"
                  size={42}
                  color="#777"
                />
                <Text style={styles.cardSubtext}>
                  No video URL was returned by the API.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* PDF AND RESOURCE LESSONS */}
        {!loading && !fetchError && isResource && (
          <View style={styles.mediaCard}>
            <Text style={styles.cardHeading}>
              Lesson File / Resource
            </Text>

            <Text style={styles.cardSubtext}>
              {resolvedUrl || 'No resource URL was returned.'}
            </Text>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                !resolvedUrl && styles.disabledButton,
              ]}
              onPress={handleOpenResource}
              disabled={!resolvedUrl}
              activeOpacity={0.8}
            >
              <Ionicons
                name="open-outline"
                size={18}
                color="#fff"
              />
              <Text style={styles.primaryButtonText}>
                Open File / PDF
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* QUIZ LESSON */}
        {!loading && !fetchError && normalizedType === 'quiz' && (
          <View style={styles.mediaCard}>
            <Text style={styles.cardHeading}>Lesson Quiz</Text>
            <Text style={styles.cardSubtext}>
              {lesson.description ||
                'Quiz questions and submission handling can be connected here.'}
            </Text>
          </View>
        )}

        {/* TEXT LESSON */}
        {!loading &&
          !fetchError &&
          !isVideo &&
          !isResource &&
          normalizedType !== 'quiz' && (
            <View style={styles.bodyCard}>
              <Text style={styles.cardHeading}>Lesson Notes</Text>

              <Text style={styles.bodyText}>
                {lesson.content ||
                  lesson.body ||
                  lesson.description ||
                  'No reading text was returned by the API.'}
              </Text>

              {resolvedUrl ? (
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleOpenResource}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="open-outline"
                    size={18}
                    color="#fff"
                  />
                  <Text style={styles.primaryButtonText}>
                    Open Attached Media
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}

        {/* RESOURCE ACTION ERROR */}
        {actionError !== '' && (
          <View style={styles.errorBox}>
            <Ionicons
              name="warning-outline"
              size={18}
              color="#ff4d4d"
            />
            <Text style={styles.errorText}>{actionError}</Text>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 12 : 4,
    paddingBottom: 12,
    gap: 10,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2c2c2c',
    gap: 6,
  },
  backText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2c2c2c',
    gap: 6,
    maxWidth: 190,
  },
  userBadgeText: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#1e1e1e',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    gap: 6,
  },
  typePillText: {
    color: '#e0e0e0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  metaText: {
    color: '#888',
    fontSize: 13,
    fontWeight: '600',
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 30,
  },
  mutedText: {
    color: '#888',
    fontSize: 14,
  },
  mediaCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2c2c2c',
    padding: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  videoWrapper: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  placeholderWrapper: {
    width: '100%',
    minHeight: 180,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#151515',
    borderRadius: 8,
    padding: 20,
  },
  bodyCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2c2c2c',
    padding: 16,
    marginBottom: 16,
  },
  cardHeading: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  cardSubtext: {
    color: '#a0a0a0',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 8,
    textAlign: 'center',
  },
  bodyText: {
    color: '#d8d8d8',
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: '#107C10',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 10,
    gap: 8,
    marginTop: 6,
  },
  disabledButton: {
    opacity: 0.45,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 77, 77, 0.1)',
    borderColor: 'rgba(255, 77, 77, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  errorText: {
    color: '#ff4d4d',
    fontSize: 13,
    flex: 1,
  },
});
