import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, endpoints } from '../../api/client';

interface WebinarItem {
  id: string | number;
  title?: string;
  subject?: string;
  date?: string;
  time?: string;
  timezone?: string;
  description?: string;
  image?: string;
  isPast?: boolean;
  is_past?: boolean;
  isBooked?: boolean;
  is_booked?: boolean;
}

interface SubjectOption {
  slug: string;
  label: string;
  course_count?: number;
}

interface BookingFormState {
  name?: string;
  email?: string;
  phone?: string;
  gender?: string;
  county?: string;
}

const GENDER_OPTIONS = ['Female', 'Male', 'Prefer not to say'];

function isWebinarPast(webinar: WebinarItem): boolean {
  if (typeof webinar.isPast === 'boolean') return webinar.isPast;
  if (typeof webinar.is_past === 'boolean') return webinar.is_past;
  return false;
}

function isWebinarBooked(webinar: WebinarItem): boolean {
  if (typeof webinar.isBooked === 'boolean') return webinar.isBooked;
  if (typeof webinar.is_booked === 'boolean') return webinar.is_booked;
  return false;
}

function truncateWords(text = '', maxWords = 50): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return `${words.slice(0, maxWords).join(' ')}...`;
}

export default function WebinarsScreen() {
  const [username, setUsername] = useState('');
  const [webinars, setWebinars] = useState<WebinarItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [webinarType, setWebinarType] = useState<'upcoming' | 'past'>('upcoming');
  const [selectedYear, setSelectedYear] = useState<string>('all');

  const [bookingId, setBookingId] = useState<string | number | null>(null);
  const [submittingId, setSubmittingId] = useState<string | number | null>(null);
  const [form, setForm] = useState<BookingFormState>({});
  const [success, setSuccess] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadInitialData() {
      setLoading(true);
      setSubjectsLoading(true);
      setError('');

      const storedName = await SecureStore.getItemAsync('userName').catch(() => null);
      if (!cancelled && storedName) {
        setUsername(storedName);
      }

      const webinarsPath =
        typeof (endpoints as any)?.webinars?.list === 'string'
          ? (endpoints as any).webinars.list
          : '/api/v1/webinars/';

      const subjectsPath =
        typeof (endpoints as any)?.courses?.subjects === 'string'
          ? (endpoints as any).courses.subjects
          : '/api/v1/subjects/';

      api
        .get<any>(webinarsPath, { signal: controller.signal })
        .then((data) => {
          if (cancelled) return;
          const items = Array.isArray(data?.results)
            ? data.results
            : Array.isArray(data)
            ? data
            : [];
          setWebinars(items);
        })
        .catch((err: any) => {
          if (cancelled || err?.name === 'AbortError') return;
          setError(err?.message || 'Could not load webinars.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });

      api
        .get<any>(subjectsPath, { signal: controller.signal })
        .then((res) => {
          if (cancelled) return;
          const list = Array.isArray(res?.results)
            ? res.results
            : Array.isArray(res)
            ? res
            : [];
          setSubjects(list);
        })
        .catch(() => {
          if (!cancelled) setSubjects([]);
        })
        .finally(() => {
          if (!cancelled) setSubjectsLoading(false);
        });
    }

    loadInitialData().catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const orderedSubjects = useMemo(
    () =>
      [...subjects].sort((a, b) =>
        String(a.label || '').localeCompare(String(b.label || ''))
      ),
    [subjects]
  );

  const years = useMemo(() => {
    const uniqueYears = new Set<number>();
    for (const w of webinars) {
      if (!w.date) continue;
      const yr = new Date(w.date).getFullYear();
      if (!Number.isNaN(yr)) uniqueYears.add(yr);
    }
    return [...uniqueYears].sort((a, b) => b - a);
  }, [webinars]);

  const activeCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count += 1;
    if (selectedSubject) count += 1;
    if (selectedYear !== 'all') count += 1;
    return count;
  }, [searchQuery, selectedSubject, selectedYear]);

  const filteredWebinars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return webinars.filter((webinar) => {
      const past = isWebinarPast(webinar);
      const matchesType = webinarType === 'upcoming' ? !past : past;

      const yr = webinar.date ? new Date(webinar.date).getFullYear() : NaN;
      const matchesYear =
        selectedYear === 'all' || (!Number.isNaN(yr) && yr === Number(selectedYear));

      const matchesSubject =
        !selectedSubject ||
        String(webinar.subject || '')
          .toLowerCase()
          .includes(selectedSubject.toLowerCase());

      const matchesQuery =
        !q ||
        String(webinar.title || '')
          .toLowerCase()
          .includes(q) ||
        String(webinar.subject || '')
          .toLowerCase()
          .includes(q) ||
        String(webinar.description || '')
          .toLowerCase()
          .includes(q);

      return matchesType && matchesYear && matchesSubject && matchesQuery;
    });
  }, [webinars, webinarType, selectedYear, selectedSubject, searchQuery]);

  const clearAll = () => {
    setSearchQuery('');
    setSelectedSubject('');
    setSelectedYear('all');
    setWebinarType('upcoming');
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const openBookingForm = (webinar: WebinarItem) => {
    setError('');
    setBookingId(webinar.id);
    setForm({
      name: username || '',
      email: '',
      phone: '',
      gender: '',
      county: '',
    });
  };

  const handleBook = async (webinar: WebinarItem) => {
    setError('');
    setSubmittingId(webinar.id);

    const payload: BookingFormState = {};
    if (form.name?.trim()) payload.name = form.name.trim();
    if (form.email?.trim()) payload.email = form.email.trim();
    if (form.phone?.trim()) payload.phone = form.phone.trim();
    if (form.gender?.trim()) payload.gender = form.gender.trim();
    if (form.county?.trim()) payload.county = form.county.trim();

    const bookPath =
      typeof (endpoints as any)?.webinars?.book === 'function'
        ? (endpoints as any).webinars.book(webinar.id)
        : `/api/v1/webinars/${encodeURIComponent(String(webinar.id))}/book/`;

    try {
      await api.post<any>(bookPath, payload);
      setSuccess((prev) => ({ ...prev, [String(webinar.id)]: true }));
      setWebinars((prev) =>
        prev.map((item) =>
          item.id === webinar.id ? { ...item, isBooked: true } : item
        )
      );
      setBookingId(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to book webinar.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* TOP BAR */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={handleBack}
          activeOpacity={0.75}
        >
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.topHeaderText}>
          <Text style={styles.topTitle} numberOfLines={1}>
            Farmer webinars
          </Text>
          <Text style={styles.topSubtitle} numberOfLines={1}>
            Home / Webinars · {filteredWebinars.length} shown
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER & STATUS PILLS */}
        <View style={styles.block}>
          <Text style={styles.heroTitle}>Farmer webinars</Text>
          <Text style={styles.bodyText}>
            Join practical, expert-led online sessions and book your place in
            advance.
          </Text>

          <View style={styles.pillRow}>
            <View style={[styles.pill, styles.pillAccent]}>
              <Ionicons name="videocam-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>Live learning</Text>
            </View>
            <View style={styles.pill}>
              <Ionicons name="calendar-outline" size={14} color="#fff" />
              <Text style={styles.pillText}>Easy booking</Text>
            </View>
          </View>
        </View>

        {/* SEARCH & FILTERS */}
        <View style={styles.block}>
          <View style={styles.filterHeaderRow}>
            <Text style={styles.blockTitle}>Filters</Text>
            {activeCount > 0 && (
              <TouchableOpacity
                style={styles.pill}
                onPress={clearAll}
                activeOpacity={0.75}
              >
                <Ionicons name="close-outline" size={14} color="#fff" />
                <Text style={styles.pillText}>Clear all ({activeCount})</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={16} color="#9e9e9e" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search webinars..."
              placeholderTextColor="#9e9e9e"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                activeOpacity={0.75}
              >
                <Ionicons name="close-circle" size={16} color="#9e9e9e" />
              </TouchableOpacity>
            )}
          </View>

          {/* UPCOMING / PAST PILLS */}
          <View style={styles.pillRow}>
            <TouchableOpacity
              style={[
                styles.pill,
                webinarType === 'upcoming' && styles.pillAccent,
              ]}
              onPress={() => setWebinarType('upcoming')}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>Upcoming</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.pill,
                webinarType === 'past' && styles.pillAccent,
              ]}
              onPress={() => setWebinarType('past')}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>Past</Text>
            </TouchableOpacity>
          </View>

          {/* YEAR PILLS */}
          {years.length > 0 && (
            <View style={styles.pillRow}>
              <TouchableOpacity
                style={[
                  styles.pill,
                  selectedYear === 'all' && styles.pillSelected,
                ]}
                onPress={() => setSelectedYear('all')}
                activeOpacity={0.75}
              >
                <Text style={styles.pillText}>All years</Text>
              </TouchableOpacity>
              {years.map((yr) => (
                <TouchableOpacity
                  key={yr}
                  style={[
                    styles.pill,
                    selectedYear === String(yr) && styles.pillSelected,
                  ]}
                  onPress={() => setSelectedYear(String(yr))}
                  activeOpacity={0.75}
                >
                  <Text style={styles.pillText}>{yr}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* SUBJECT PILLS */}
          {!subjectsLoading && orderedSubjects.length > 0 && (
            <View style={styles.pillRow}>
              <TouchableOpacity
                style={[
                  styles.pill,
                  selectedSubject === '' && styles.pillSelected,
                ]}
                onPress={() => setSelectedSubject('')}
                activeOpacity={0.75}
              >
                <Text style={styles.pillText}>All subjects</Text>
              </TouchableOpacity>
              {orderedSubjects.map((sub) => {
                const isSelected = selectedSubject === sub.slug;
                return (
                  <TouchableOpacity
                    key={sub.slug}
                    style={[styles.pill, isSelected && styles.pillSelected]}
                    onPress={() =>
                      setSelectedSubject(isSelected ? '' : sub.slug)
                    }
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={isSelected ? 'checkmark' : 'leaf-outline'}
                      size={14}
                      color="#fff"
                    />
                    <Text style={styles.pillText}>
                      {sub.label}
                      {typeof sub.course_count === 'number'
                        ? ` (${sub.course_count})`
                        : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* LOADING / ERROR */}
        {loading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.mutedText}>Loading webinars...</Text>
          </View>
        )}

        {error !== '' && (
          <View style={styles.card}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={[styles.pill, styles.pillAccent, { alignSelf: 'flex-start', marginTop: 6 }]}
              onPress={clearAll}
              activeOpacity={0.75}
            >
              <Text style={styles.pillText}>Reset filters</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* EMPTY STATE */}
        {!loading && error === '' && filteredWebinars.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No webinars found</Text>
            <Text style={styles.mutedText}>
              Try switching between Upcoming and Past or clearing active filters.
            </Text>
          </View>
        )}

        {/* WEBINAR CARDS */}
        {!loading &&
          error === '' &&
          filteredWebinars.map((webinar) => {
            const past = isWebinarPast(webinar);
            const booked = isWebinarBooked(webinar) || Boolean(success[String(webinar.id)]);
            const isFormOpen = bookingId === webinar.id;
            const isSubmitting = submittingId === webinar.id;

            return (
              <View key={String(webinar.id)} style={styles.card}>
                {webinar.image ? (
                  <Image
                    source={{ uri: webinar.image }}
                    style={styles.cardImage}
                    resizeMode="cover"
                  />
                ) : null}

                <Text style={styles.subjectLabel}>
                  {(webinar.subject || 'WEBINAR').toUpperCase()}
                </Text>

                <Text style={styles.cardTitle}>
                  {webinar.title || 'Untitled Webinar'}
                </Text>

                {(webinar.date || webinar.time) && (
                  <Text style={styles.mutedText}>
                    {[webinar.date, webinar.time, webinar.timezone]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                )}

                {webinar.description ? (
                  <Text style={styles.bodyText}>
                    {truncateWords(webinar.description, 50)}
                  </Text>
                ) : null}

                <View style={styles.cardFooterRow}>
                  <View style={styles.pill}>
                    <Ionicons
                      name={past ? 'time-outline' : 'calendar-outline'}
                      size={14}
                      color="#fff"
                    />
                    <Text style={styles.pillText}>
                      {past ? 'Past webinar' : 'Live session'}
                    </Text>
                  </View>

                  {past ? (
                    <View style={[styles.pill, styles.pillDisabled]}>
                      <Text style={styles.pillText}>Session ended</Text>
                    </View>
                  ) : booked ? (
                    <View style={[styles.pill, styles.pillSelected]}>
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color="#4cd964"
                      />
                      <Text style={styles.pillText}>Booked</Text>
                    </View>
                  ) : !isFormOpen ? (
                    <TouchableOpacity
                      style={[styles.pill, styles.pillAccent]}
                      onPress={() => openBookingForm(webinar)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.pillText}>Book webinar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {isFormOpen && !past && !booked && (
                  <View style={styles.formBox}>
                    <Text style={styles.formTitle}>Confirm registration</Text>

                    <TextInput
                      style={styles.input}
                      placeholder="Full name"
                      placeholderTextColor="#9e9e9e"
                      value={form.name || ''}
                      onChangeText={(val) =>
                        setForm((prev) => ({ ...prev, name: val }))
                      }
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="Email"
                      placeholderTextColor="#9e9e9e"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      value={form.email || ''}
                      onChangeText={(val) =>
                        setForm((prev) => ({ ...prev, email: val }))
                      }
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="Phone number"
                      placeholderTextColor="#9e9e9e"
                      keyboardType="phone-pad"
                      value={form.phone || ''}
                      onChangeText={(val) =>
                        setForm((prev) => ({ ...prev, phone: val }))
                      }
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="County"
                      placeholderTextColor="#9e9e9e"
                      value={form.county || ''}
                      onChangeText={(val) =>
                        setForm((prev) => ({ ...prev, county: val }))
                      }
                    />

                    <View style={styles.pillRow}>
                      {GENDER_OPTIONS.map((opt) => (
                        <TouchableOpacity
                          key={opt}
                          style={[
                            styles.pill,
                            form.gender === opt && styles.pillSelected,
                          ]}
                          onPress={() =>
                            setForm((prev) => ({ ...prev, gender: opt }))
                          }
                          activeOpacity={0.75}
                        >
                          <Text style={styles.pillText}>{opt}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={styles.pillRow}>
                      <TouchableOpacity
                        style={[styles.pill, styles.pillAccent]}
                        disabled={isSubmitting}
                        onPress={() => handleBook(webinar)}
                        activeOpacity={0.75}
                      >
                        <Text style={styles.pillText}>
                          {isSubmitting ? 'Booking...' : 'Confirm booking'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.pill}
                        disabled={isSubmitting}
                        onPress={() => setBookingId(null)}
                        activeOpacity={0.75}
                      >
                        <Text style={styles.pillText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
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
    gap: 20,
  },
  block: {
    gap: 10,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  blockTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 28,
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
  pillAccent: {
    backgroundColor: '#107C10',
    borderColor: '#107C10',
  },
  pillSelected: {
    backgroundColor: '#242424',
    borderColor: '#4cd964',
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
  card: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  cardImage: {
    width: '100%',
    height: 160,
    borderRadius: 8,
    backgroundColor: '#242424',
  },
  subjectLabel: {
    color: '#9e9e9e',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  cardTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  formBox: {
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 10,
    padding: 12,
    gap: 10,
    marginTop: 6,
  },
  formTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#ffffff',
    fontSize: 14,
  },
  bodyText: {
    color: '#c7c7c7',
    fontSize: 14,
    lineHeight: 22,
  },
  mutedText: {
    color: '#9e9e9e',
    fontSize: 13,
    lineHeight: 19,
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