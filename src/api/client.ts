import * as SecureStore from 'expo-secure-store';

import { endpoints } from './endpoints';

const DEFAULT_DEV_ORIGIN = 'https://mkulima.kalro.org';
const DEFAULT_PROD_ORIGIN = 'https://mkulima.kalro.org';

function resolveApiOrigin(): string {
  const appEnv = (
    process.env.EXPO_PUBLIC_APP_ENV ||
    (__DEV__ ? 'development' : 'production')
  )
    .trim()
    .toLowerCase();

  const devUrl = (process.env.EXPO_PUBLIC_API_DEV_URL || '').trim();
  const prodUrl = (process.env.EXPO_PUBLIC_API_PROD_URL || '').trim();

  const selected =
    appEnv === 'production' || appEnv === 'prod'
      ? prodUrl || DEFAULT_PROD_ORIGIN
      : devUrl || DEFAULT_DEV_ORIGIN;

  return selected.replace(/\/+$/, '');
}

export const API_ORIGIN = resolveApiOrigin();

export interface RequestOptions extends Omit<RequestInit, 'headers' | 'body'> {
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  signal?: AbortSignal;
}

async function getAuthHeader(): Promise<string | null> {
  const token = await SecureStore.getItemAsync('userToken');
  if (!token) return null;
  return token.startsWith('Bearer ') || token.startsWith('Token ')
    ? token
    : `Bearer ${token}`;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, headers = {}, auth = true, method = 'GET', signal, ...rest } =
    options;

  const normalizedPath = path.startsWith('http')
    ? path
    : `${API_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;

  const reqHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (auth) {
    const authHeader = await getAuthHeader();
    if (authHeader) {
      reqHeaders.Authorization = authHeader;
    }
  }

  let serializedBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (typeof body === 'string' || body instanceof FormData) {
      serializedBody = body as BodyInit;
    } else {
      reqHeaders['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(body);
    }
  }

  const response = await fetch(normalizedPath, {
    ...rest,
    method,
    headers: reqHeaders,
    body: serializedBody,
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `API request failed (${response.status}): ${errorText || normalizedPath}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

export const api = {
  get: <T = any>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),

  post: <T = any>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ) => apiRequest<T>(path, { ...options, method: 'POST', body }),

  patch: <T = any>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ) => apiRequest<T>(path, { ...options, method: 'PATCH', body }),

  put: <T = any>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ) => apiRequest<T>(path, { ...options, method: 'PUT', body }),

  delete: <T = any>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),

  lessons: {
    detail: (courseSlug: string, lessonId: string, signal?: AbortSignal) =>
      apiRequest<any>(endpoints.lessons.detail(courseSlug, lessonId), {
        method: 'GET',
        signal,
      }),
    setCompleted: async (
      courseSlug: string,
      lessonId: string,
      completed: boolean
    ) => {
      const actionPath = completed
        ? endpoints.lessons.complete(lessonId)
        : endpoints.lessons.uncomplete(lessonId);
      const payload = {
        lesson_id: lessonId,
        course_slug: courseSlug,
        completed,
        is_completed: completed,
      };
      try {
        return await apiRequest<any>(actionPath, {
          method: 'POST',
          body: payload,
        });
      } catch (err: any) {
        if (String(err?.message || '').includes('(404)')) {
          return apiRequest<any>(endpoints.lessons.toggle(lessonId), {
            method: 'POST',
            body: payload,
          });
        }
        throw err;
      }
    },
    lastLesson: (courseSlug: string) =>
      apiRequest<any>(endpoints.lessons.lastLesson(courseSlug), { method: 'GET' }),
  },

  progress: {
    list: () => apiRequest<any>(endpoints.progress.list, { method: 'GET' }),
    detail: (courseSlug: string) =>
      apiRequest<any>(endpoints.progress.detail(courseSlug), { method: 'GET' }),
    resume: (courseSlug: string) =>
      apiRequest<any>(endpoints.progress.resume(courseSlug), { method: 'GET' }),
    rebuild: (courseSlug: string) =>
      apiRequest<any>(endpoints.progress.rebuild(courseSlug), {
        method: 'POST',
      }),
    completions: () =>
      apiRequest<any>(endpoints.progress.completions, { method: 'GET' }),
    activity: () =>
      apiRequest<any>(endpoints.progress.activity, { method: 'GET' }),
    streak: () => apiRequest<any>(endpoints.progress.streak, { method: 'GET' }),
  },

  badges: {
    list: () => apiRequest<any>(endpoints.badges.list, { method: 'GET' }),
    detail: (badgeId: string | number) =>
      apiRequest<any>(endpoints.badges.detail(badgeId), { method: 'GET' }),
  },
};

export { endpoints };