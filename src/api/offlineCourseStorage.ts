import * as FileSystem from 'expo-file-system/legacy';

import { api, endpoints } from '../api/client';

export interface OfflineCourseBundle {
  slug: string;
  savedAt: string;
  course: any;
  lessons: any[];
  localCoverUri?: string;
}

const ROOT_DIR = `${FileSystem.documentDirectory ?? ''}offline_courses/`;

function getCourseDir(slug: string): string {
  const safeSlug = encodeURIComponent(String(slug).trim());
  return `${ROOT_DIR}${safeSlug}/`;
}

function getCourseJsonPath(slug: string): string {
  return `${getCourseDir(slug)}course.json`;
}

function guessExtension(url: string, fallback = '.bin'): string {
  const clean = url.split('?')[0] || '';
  const match = clean.match(/\.(jpg|jpeg|png|webp|gif|mp4|mp3|pdf)$/i);
  return match ? match[0].toLowerCase() : fallback;
}

async function downloadAsset(
  url: string | undefined | null,
  destPath: string
): Promise<string | undefined> {
  if (!url || typeof url !== 'string' || !url.startsWith('http')) {
    return undefined;
  }
  try {
    const result = await FileSystem.downloadAsync(url, destPath);
    return result.status >= 200 && result.status < 300 ? result.uri : undefined;
  } catch {
    return undefined;
  }
}

export async function isCourseSavedOffline(slug: string): Promise<boolean> {
  if (!slug || !FileSystem.documentDirectory) return false;
  const info = await FileSystem.getInfoAsync(getCourseJsonPath(slug));
  return info.exists;
}

export async function getOfflineCourse(
  slug: string
): Promise<OfflineCourseBundle | null> {
  if (!slug || !FileSystem.documentDirectory) return null;
  const jsonPath = getCourseJsonPath(slug);
  const info = await FileSystem.getInfoAsync(jsonPath);
  if (!info.exists) return null;

  try {
    const raw = await FileSystem.readAsStringAsync(jsonPath);
    return JSON.parse(raw) as OfflineCourseBundle;
  } catch {
    return null;
  }
}

export async function removeOfflineCourse(slug: string): Promise<void> {
  if (!slug || !FileSystem.documentDirectory) return;
  await FileSystem.deleteAsync(getCourseDir(slug), { idempotent: true });
}

export async function saveCourseOffline(
  slug: string,
  onProgress?: (label: string) => void
): Promise<OfflineCourseBundle> {
  if (!FileSystem.documentDirectory) {
    throw new Error('Local file storage is unavailable on this device.');
  }

  const courseDir = getCourseDir(slug);
  const mediaDir = `${courseDir}media/`;
  await FileSystem.makeDirectoryAsync(mediaDir, { intermediates: true });

  onProgress?.('Fetching course details...');
  const detailPath =
    typeof (endpoints as any)?.courses?.detail === 'function'
      ? (endpoints as any).courses.detail(slug)
      : `/api/v1/courses/${slug}/`;

  const courseData = await api.get<any>(detailPath, { auth: false });

  // Pull lessons/modules if nested on courseData or from a dedicated endpoint
  let lessons: any[] = Array.isArray(courseData?.lessons)
    ? courseData.lessons
    : Array.isArray(courseData?.modules)
    ? courseData.modules
    : [];

  if (lessons.length === 0) {
    try {
      onProgress?.('Fetching course lessons...');
      const lessonsRes = await api.get<any>(
        `/api/v1/courses/${slug}/lessons/`,
        { auth: false }
      );
      lessons = Array.isArray(lessonsRes)
        ? lessonsRes
        : Array.isArray(lessonsRes?.results)
        ? lessonsRes.results
        : [];
    } catch {
      lessons = [];
    }
  }

  onProgress?.('Downloading course media...');
  const coverUrl =
    courseData?.image || courseData?.thumbnail || courseData?.cover_image;
  const localCoverUri = await downloadAsset(
    coverUrl,
    `${mediaDir}cover${guessExtension(coverUrl || '', '.jpg')}`
  );

  // Download any media attached to lessons (e.g., image, video_url, file_url)
  const downloadedLessons = await Promise.all(
    lessons.map(async (lesson: any, idx: number) => {
      if (!lesson || typeof lesson !== 'object') return lesson;
      const updated = { ...lesson };

      const mediaCandidates = ['image', 'thumbnail', 'media_url', 'file_url'];
      for (const field of mediaCandidates) {
        const val = updated[field];
        if (typeof val === 'string' && val.startsWith('http')) {
          const localUri = await downloadAsset(
            val,
            `${mediaDir}lesson_${idx}_${field}${guessExtension(val)}`
          );
          if (localUri) {
            updated[`local_${field}`] = localUri;
          }
        }
      }

      return updated;
    })
  );

  const bundle: OfflineCourseBundle = {
    slug,
    savedAt: new Date().toISOString(),
    course: {
      ...courseData,
      image: localCoverUri || courseData?.image || '',
    },
    lessons: downloadedLessons,
    localCoverUri,
  };

  await FileSystem.writeAsStringAsync(
    getCourseJsonPath(slug),
    JSON.stringify(bundle)
  );

  return bundle;
}