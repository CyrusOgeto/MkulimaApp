/**
 * Single source of truth for every API path the frontend uses.
 *
 * Rule: this file owns the version prefix. The origin is owned by `client.ts`,
 * and `client.ts` concatenates them.
 */

export const API_VERSION = 'v1';
export const API_PREFIX = `/api/${API_VERSION}`;

const v = API_PREFIX;

// Small helper: always encode path segments so UUIDs, slugs, and any
// future identifiers survive the URL round-trip.
const enc = (s: string | number): string => encodeURIComponent(String(s));

export const endpoints = {
  auth: {
    register: `${v}/auth/register/`,
    login: `${v}/auth/login/`,
    logout: `${v}/auth/logout/`,
    me: `${v}/auth/me/`,
    profile: `${v}/auth/me/profile/`,
    password: `${v}/auth/me/password/`,
    checkEmail: `${v}/auth/check/email/`,
    checkPhone: `${v}/auth/check/phone/`,
    tokenRefresh: `${v}/auth/token/refresh/`,
  },

  subjects: {
    list: `${v}/subjects/`,
    detail: (slug: string | number) => `${v}/subjects/${enc(slug)}/`,
  },

  courses: {
    list: `${v}/courses/`,
    detail: (slug: string | number) => `${v}/courses/${enc(slug)}/`,
    curriculum: (slug: string | number) => `${v}/courses/${enc(slug)}/curriculum/`,
    resources: (slug: string | number) => `${v}/courses/${enc(slug)}/resources/`,
    related: (slug: string | number) => `${v}/courses/${enc(slug)}/related/`,
    popular: `${v}/courses/popular/`,
    publish: (slug: string | number) => `${v}/courses/${enc(slug)}/publish/`,
  },

  lessons: {
    /**
     * `identifier` may be a slug ("m2l1") OR a UUID. The backend
     * resolves either form. Encoding handles any characters in slugs.
     */
    detail: (courseSlug: string | number, identifier: string | number) =>
      `${v}/courses/${enc(courseSlug)}/lessons/${enc(identifier)}/`,

    complete: (lessonId: string | number) =>
      `${v}/progress/lessons/${enc(lessonId)}/complete/`,
    uncomplete: (lessonId: string | number) =>
      `${v}/progress/lessons/${enc(lessonId)}/uncomplete/`,
    toggle: (lessonId: string | number) =>
      `${v}/progress/lessons/${enc(lessonId)}/toggle/`,
    lastLesson: (courseSlug: string | number) =>
      `${v}/progress/courses/${enc(courseSlug)}/last-lesson/`,
    quiz: (lessonId: string | number) =>
      `${v}/progress/lessons/${enc(lessonId)}/quiz/`,
  },

  progress: {
    list: `${v}/progress/`,
    detail: (courseSlug: string | number) => `${v}/progress/${enc(courseSlug)}/`,
    resume: (courseSlug: string | number) =>
      `${v}/progress/${enc(courseSlug)}/resume/`,
    rebuild: (courseSlug: string | number) =>
      `${v}/progress/${enc(courseSlug)}/rebuild/`,
    completions: `${v}/progress/completions/`,
    activity: `${v}/progress/activity/`,
    streak: `${v}/progress/streak/`,
  },

  badges: {
    list: `${v}/badges/`,
    detail: (badgeId: string | number) => `${v}/badges/${enc(badgeId)}/`,
    verify: (badgeId: string | number) => `${v}/badges/verify/${enc(badgeId)}/`,
    png: (badgeId: string | number) => `${v}/badges/${enc(badgeId)}/png/`,
    templates: `${v}/badge-templates/`,
  },

  fielddays: {
    list: `${v}/fielddays/`,
    detail: (slug: string | number) => `${v}/fielddays/${enc(slug)}/`,
    upcoming: `${v}/fielddays/upcoming/`,
    myBookings: `${v}/fielddays/my-bookings/`,
    book: (slug: string | number) => `${v}/fielddays/${enc(slug)}/book/`,
    cancel: (slug: string | number) => `${v}/fielddays/${enc(slug)}/cancel/`,
    bookings: (slug: string | number) => `${v}/fielddays/${enc(slug)}/bookings/`,
    checkin: `${v}/fielddays/checkin/`,
    attendance: (slug: string | number) =>
      `${v}/fielddays/${enc(slug)}/attendance/`,
  },

  webinars: {
    list: `${v}/webinars/`,
    detail: (slug: string | number) => `${v}/webinars/${enc(slug)}/`,
    book: (id: string | number) => `${v}/webinars/${enc(id)}/book/`,
  },

  counties: {
    list: `${v}/counties/`,
    detail: (code: string | number) => `${v}/counties/${enc(code)}/`,
    subCounties: (code: string | number) =>
      `${v}/counties/${enc(code)}/sub-counties/`,
    regions: `${v}/counties/regions/`,
  },

  dashboard: {
    learner: `${v}/dashboard/`,
    county: (code: string | number) => `${v}/dashboard/county/${enc(code)}/`,
    refresh: `${v}/dashboard/refresh/`,
  },

  media: {
    assets: `${v}/media/assets/`,
    asset: (id: string | number) => `${v}/media/assets/${enc(id)}/`,
    playback: (id: string | number) => `${v}/media/assets/${enc(id)}/playback-url/`,
    download: (id: string | number) =>
      `${v}/media/assets/${enc(id)}/download-url/`,
    initiate: `${v}/media/uploads/initiate/`,
    complete: `${v}/media/uploads/complete/`,
    attachManifest: (id: string | number) =>
      `${v}/media/assets/${enc(id)}/attach-manifest/`,
  },

  pathways: {
    list: `${v}/pathways/`,
    detail: (slug: string | number) => `${v}/pathways/${enc(slug)}/`,
  },
} as const;