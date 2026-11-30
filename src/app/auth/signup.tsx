import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const API_BASE = 'https://mkulima.kalro.org/api/v1';

const STEPS = ['Account', 'Personal', 'Location', 'Farming', 'Preferences'] as const;

const KENYA_COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa',
  'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi',
  'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos',
  'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', "Murang'a",
  'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri',
  'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans Nzoia',
  'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot',
];

const ROLES = [
  { value: 'farmer', label: 'Farmer / Producer' },
  { value: 'extension', label: 'Extension Officer' },
  { value: 'agrodealer', label: 'Agro-dealer / Input Supplier' },
  { value: 'student', label: 'Student / Researcher' },
  { value: 'cooperative', label: 'Cooperative / Group Leader' },
  { value: 'other', label: 'Other' },
];

const VALUE_CHAINS = [
  {
    group: 'Cereals & Legumes',
    options: ['Maize', 'Beans', 'Sorghum', 'Millet', 'Green Grams', 'Cowpeas', 'Rice', 'Wheat'],
  },
  {
    group: 'Horticulture & Cash Crops',
    options: ['Tomatoes', 'Kale / Sukuma', 'Onions', 'Irish Potato', 'Sweet Potato', 'Avocado', 'Mango', 'Coffee', 'Tea'],
  },
  {
    group: 'Livestock & Fisheries',
    options: ['Dairy Cattle', 'Beef Cattle', 'Poultry', 'Goats & Sheep', 'Pigs', 'Beekeeping', 'Aquaculture'],
  },
];

const GROUP_SIZES = [
  { value: '1-10', label: '1 – 10 members' },
  { value: '11-30', label: '11 – 30 members' },
  { value: '31-100', label: '31 – 100 members' },
  { value: '100+', label: 'Over 100 members' },
];

const GENDERS = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
  { value: 'prefer-not', label: 'Prefer not to say' },
];

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'sw', label: 'Kiswahili' },
];

const CHANNELS = [
  { value: 'app', label: 'Mobile app' },
  { value: 'sms', label: 'SMS' },
  { value: 'web', label: 'Web browser' },
  { value: 'usd', label: 'Field / USSD' },
];

type FormState = {
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  gender: string;
  dob: string;
  nationalId: string;
  county: string;
  subCounty: string;
  ward: string;
  role: string;
  valueChains: string[];
  acreage: string;
  groupName: string;
  groupSize: string;
  language: string;
  channel: string;
  consentData: boolean;
  consentUpdates: boolean;
};

const initialState: FormState = {
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  firstName: '',
  lastName: '',
  gender: '',
  dob: '',
  nationalId: '',
  county: '',
  subCounty: '',
  ward: '',
  role: 'farmer',
  valueChains: [],
  acreage: '',
  groupName: '',
  groupSize: '',
  language: 'en',
  channel: 'app',
  consentData: false,
  consentUpdates: true,
};

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: '', score: 0, color: '#3a3a3a' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { label: 'Weak', score: 1, color: '#ef4444' };
  if (score === 2) return { label: 'Fair', score: 2, color: '#f59e0b' };
  if (score === 3) return { label: 'Good', score: 3, color: '#107C10' };
  return { label: 'Strong', score: 4, color: '#16a34a' };
}

export default function SignupScreen() {
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(0);
  const [values, setValues] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [countyModalOpen, setCountyModalOpen] = useState(false);
  const [countySearch, setCountySearch] = useState('');

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[k];
        return copy;
      });
    }
  };

  const toggleChain = (chain: string) => {
    setValues((s) => ({
      ...s,
      valueChains: s.valueChains.includes(chain)
        ? s.valueChains.filter((c) => c !== chain)
        : [...s.valueChains, chain],
    }));
    if (errors.valueChains || errors.value_chains) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.valueChains;
        delete copy.value_chains;
        return copy;
      });
    }
  };

  const checkAvailability = async (type: 'email' | 'phone', val: string): Promise<boolean> => {
    try {
      const res = await fetch(
        `${API_BASE}/auth/check-${type}/?${type}=${encodeURIComponent(val)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return true; // Don't block offline/unreachable checks until submit
      const data = await res.json();
      return data?.available !== false;
    } catch {
      return true;
    }
  };

  const validateStep = async (): Promise<boolean> => {
    const e: Record<string, string> = {};

    if (step === 0) {
      if (!values.email.trim()) {
        e.email = 'Email is required.';
      } else if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) {
        e.email = 'Enter a valid email.';
      } else {
        const ok = await checkAvailability('email', values.email.trim().toLowerCase());
        if (!ok) e.email = 'An account with this email already exists.';
      }

      if (!values.phone.trim()) {
        e.phone = 'Phone number is required.';
      } else if (!/^(\+?254|0)?[17]\d{8}$/.test(values.phone.replace(/\s/g, ''))) {
        e.phone = 'Enter a valid Kenyan phone number.';
      } else {
        const ok = await checkAvailability('phone', values.phone.trim());
        if (!ok) e.phone = 'An account with this phone number already exists.';
      }

      if (!values.password) {
        e.password = 'Password is required.';
      } else if (values.password.length < 8) {
        e.password = 'Use at least 8 characters.';
      }

      if (values.password !== values.confirmPassword) {
        e.confirmPassword = 'Passwords do not match.';
      }
    }

    if (step === 1) {
      if (!values.firstName.trim()) e.firstName = 'First name is required.';
      if (!values.lastName.trim()) e.lastName = 'Last name is required.';
      if (!values.gender) e.gender = 'Select an option.';
      if (values.dob.trim()) {
        const parsed = new Date(values.dob.trim());
        if (Number.isNaN(parsed.getTime())) {
          e.dob = 'Use YYYY-MM-DD format.';
        } else {
          const age = (Date.now() - parsed.getTime()) / (365.25 * 24 * 3600 * 1000);
          if (age < 13) e.dob = 'You must be at least 13 years old.';
        }
      }
    }

    if (step === 2) {
      if (!values.county) e.county = 'Select your county.';
    }

    if (step === 3) {
      if (values.valueChains.length === 0) {
        e.valueChains = 'Pick at least one value chain.';
      }
    }

    if (step === 4) {
      if (!values.consentData) {
        e.consentData = 'Please accept the data policy to continue.';
      }
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = async () => {
    setServerError('');
    setBusy(true);
    const valid = await validateStep();
    setBusy(false);
    if (valid) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const prev = () => {
    setServerError('');
    setStep((s) => Math.max(s - 1, 0));
  };

  const submit = async () => {
    setServerError('');
    setBusy(true);
    const valid = await validateStep();
    if (!valid) {
      setBusy(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/auth/register/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: values.email.trim().toLowerCase(),
          phone: values.phone.trim(),
          password: values.password,
          confirm_password: values.confirmPassword,
          first_name: values.firstName.trim(),
          last_name: values.lastName.trim(),
          gender: values.gender || '',
          date_of_birth: values.dob.trim() || null,
          national_id: values.nationalId.trim() || '',
          county: values.county,
          sub_county: values.subCounty.trim(),
          ward: values.ward.trim(),
          role: values.role,
          value_chains: values.valueChains,
          acreage: values.acreage.trim() || null,
          group_name: values.groupName.trim(),
          group_size: values.groupSize,
          preferred_language: values.language,
          preferred_channel: values.channel,
          consent_data: values.consentData,
          consent_updates: values.consentUpdates,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data?.errors && typeof data.errors === 'object') {
          const flatErrors: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.errors)) {
            flatErrors[k] = Array.isArray(v) ? String(v[0]) : String(v);
          }
          setErrors(flatErrors);
          setServerError(data.message || 'Please fix the highlighted fields.');

          const fieldToStep: Record<string, number> = {
            email: 0, phone: 0, password: 0, confirm_password: 0,
            first_name: 1, last_name: 1, gender: 1, date_of_birth: 1, national_id: 1,
            county: 2, sub_county: 2, ward: 2,
            role: 3, value_chains: 3, acreage: 3, group_name: 3, group_size: 3,
            preferred_language: 4, preferred_channel: 4, consent_data: 4,
          };
          const firstBadStep = Math.min(
            ...Object.keys(flatErrors).map((k) => fieldToStep[k] ?? 0)
          );
          if (Number.isFinite(firstBadStep)) setStep(firstBadStep);
        } else {
          setServerError(
            data?.detail || data?.message || 'Could not create your account.'
          );
        }
        return;
      }

      router.replace('/auth/login' as any);
    } catch {
      setServerError("Couldn't connect to KALRO servers.");
    } finally {
      setBusy(false);
    }
  };

  const progress = useMemo(
    () => Math.round(((step + 1) / STEPS.length) * 100),
    [step]
  );

  const filteredCounties = useMemo(() => {
    const q = countySearch.trim().toLowerCase();
    if (!q) return KENYA_COUNTIES;
    return KENYA_COUNTIES.filter((c) => c.toLowerCase().includes(q));
  }, [countySearch]);

  const strength = useMemo(() => getPasswordStrength(values.password), [values.password]);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Create your free account</Text>
          <Text style={styles.subtitle}>
            It takes 2 minutes and unlocks all courses and badges.
          </Text>
        </View>

        {/* Progress Bar & Step Indicators */}
        <View style={styles.progressSection}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
          <View style={styles.stepsRow}>
            {STEPS.map((label, i) => {
              const active = i <= step;
              const current = i === step;
              return (
                <View key={label} style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepBadge,
                      active && styles.stepBadgeOn,
                      current && styles.stepBadgeCurrent,
                    ]}
                  >
                    <Text style={[styles.stepNum, active && styles.stepNumOn]}>
                      {i + 1}
                    </Text>
                  </View>
                  <Text
                    style={[styles.stepLabel, active && styles.stepLabelOn]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Inline Server Status Text (No red error box) */}
        {!!serverError && (
          <Text
            style={[
              styles.inlineStatus,
              serverError.toLowerCase().includes("couldn't connect")
                ? styles.statusMuted
                : styles.statusError,
            ]}
          >
            {serverError}
          </Text>
        )}

        {/* ─── Step 1 — Account ─────────────────────────────── */}
        {step === 0 && (
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <Ionicons name="key-outline" size={18} color="#107C10" />
              <Text style={styles.stepTitle}>Account details</Text>
            </View>

            <Text style={styles.label}>
              Email address <Text style={styles.req}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, !!(errors.email) && styles.inputError]}
              value={values.email}
              onChangeText={(t) => set('email', t)}
              placeholder="you@example.com"
              placeholderTextColor="#7a7a7a"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {!!errors.email && <Text style={styles.fieldError}>{errors.email}</Text>}

            <Text style={styles.label}>
              Phone number <Text style={styles.req}>*</Text>
            </Text>
            <Text style={styles.hint}>Used for SMS reminders and account recovery.</Text>
            <TextInput
              style={[styles.input, !!(errors.phone) && styles.inputError]}
              value={values.phone}
              onChangeText={(t) => set('phone', t)}
              placeholder="07XX XXX XXX"
              placeholderTextColor="#7a7a7a"
              keyboardType="phone-pad"
            />
            {!!errors.phone && <Text style={styles.fieldError}>{errors.phone}</Text>}

            <Text style={styles.label}>
              Password <Text style={styles.req}>*</Text>
            </Text>
            <View style={[styles.passwordWrap, !!(errors.password) && styles.inputError]}>
              <TextInput
                style={styles.passwordInput}
                value={values.password}
                onChangeText={(t) => set('password', t)}
                placeholder="At least 8 characters"
                placeholderTextColor="#7a7a7a"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowPassword((p) => !p)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color="#8e8e8e"
                />
              </TouchableOpacity>
            </View>
            {values.password.length > 0 && (
              <View style={styles.strengthRow}>
                <View style={styles.strengthBars}>
                  {[1, 2, 3, 4].map((lvl) => (
                    <View
                      key={lvl}
                      style={[
                        styles.strengthBar,
                        {
                          backgroundColor:
                            strength.score >= lvl ? strength.color : '#242424',
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text style={[styles.strengthLabel, { color: strength.color }]}>
                  {strength.label}
                </Text>
              </View>
            )}
            {!!errors.password && <Text style={styles.fieldError}>{errors.password}</Text>}

            <Text style={styles.label}>
              Confirm password <Text style={styles.req}>*</Text>
            </Text>
            <View
              style={[
                styles.passwordWrap,
                !!(errors.confirmPassword || errors.confirm_password) && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                value={values.confirmPassword}
                onChangeText={(t) => set('confirmPassword', t)}
                placeholder="Re-enter password"
                placeholderTextColor="#7a7a7a"
                secureTextEntry={!showConfirm}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowConfirm((p) => !p)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color="#8e8e8e"
                />
              </TouchableOpacity>
            </View>
            {!!(errors.confirmPassword || errors.confirm_password) && (
              <Text style={styles.fieldError}>
                {errors.confirmPassword || errors.confirm_password}
              </Text>
            )}
          </View>
        )}

        {/* ─── Step 2 — Personal ────────────────────────────── */}
        {step === 1 && (
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <Ionicons name="person-outline" size={18} color="#107C10" />
              <Text style={styles.stepTitle}>Personal details</Text>
            </View>

            <Text style={styles.label}>
              First name <Text style={styles.req}>*</Text>
            </Text>
            <TextInput
              style={[
                styles.input,
                !!(errors.firstName || errors.first_name) && styles.inputError,
              ]}
              value={values.firstName}
              onChangeText={(t) => set('firstName', t)}
              placeholder="First name"
              placeholderTextColor="#7a7a7a"
            />
            {!!(errors.firstName || errors.first_name) && (
              <Text style={styles.fieldError}>{errors.firstName || errors.first_name}</Text>
            )}

            <Text style={styles.label}>
              Last name <Text style={styles.req}>*</Text>
            </Text>
            <TextInput
              style={[
                styles.input,
                !!(errors.lastName || errors.last_name) && styles.inputError,
              ]}
              value={values.lastName}
              onChangeText={(t) => set('lastName', t)}
              placeholder="Last name"
              placeholderTextColor="#7a7a7a"
            />
            {!!(errors.lastName || errors.last_name) && (
              <Text style={styles.fieldError}>{errors.lastName || errors.last_name}</Text>
            )}

            <Text style={styles.label}>
              Gender <Text style={styles.req}>*</Text>
            </Text>
            <View style={styles.pillWrap}>
              {GENDERS.map((g) => {
                const selected = values.gender === g.value;
                return (
                  <TouchableOpacity
                    key={g.value}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => set('gender', g.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {!!errors.gender && <Text style={styles.fieldError}>{errors.gender}</Text>}

            <Text style={styles.label}>Date of birth</Text>
            <Text style={styles.hint}>Optional — helps us tailor youth programs (YYYY-MM-DD).</Text>
            <TextInput
              style={[
                styles.input,
                !!(errors.dob || errors.date_of_birth) && styles.inputError,
              ]}
              value={values.dob}
              onChangeText={(t) => set('dob', t)}
              placeholder="1998-05-14"
              placeholderTextColor="#7a7a7a"
              keyboardType="numbers-and-punctuation"
            />
            {!!(errors.dob || errors.date_of_birth) && (
              <Text style={styles.fieldError}>{errors.dob || errors.date_of_birth}</Text>
            )}

            <Text style={styles.label}>National ID / Passport number</Text>
            <Text style={styles.hint}>Optional now — required later for certified badges.</Text>
            <TextInput
              style={[
                styles.input,
                !!(errors.nationalId || errors.national_id) && styles.inputError,
              ]}
              value={values.nationalId}
              onChangeText={(t) => set('nationalId', t)}
              placeholder="e.g. 12345678"
              placeholderTextColor="#7a7a7a"
            />
            {!!(errors.nationalId || errors.national_id) && (
              <Text style={styles.fieldError}>
                {errors.nationalId || errors.national_id}
              </Text>
            )}
          </View>
        )}

        {/* ─── Step 3 — Location ────────────────────────────── */}
        {step === 2 && (
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <Ionicons name="location-outline" size={18} color="#107C10" />
              <Text style={styles.stepTitle}>Where do you farm?</Text>
            </View>

            <Text style={styles.label}>
              County <Text style={styles.req}>*</Text>
            </Text>
            <Text style={styles.hint}>
              We use this to show you the right field days and extension contacts.
            </Text>
            <TouchableOpacity
              style={[styles.selectBtn, !!errors.county && styles.inputError]}
              onPress={() => setCountyModalOpen(true)}
              activeOpacity={0.8}
            >
              <Text
                style={
                  values.county ? styles.selectBtnText : styles.selectBtnPlaceholder
                }
              >
                {values.county || 'Select county…'}
              </Text>
              <Ionicons name="chevron-down" size={18} color="#8e8e8e" />
            </TouchableOpacity>
            {!!errors.county && <Text style={styles.fieldError}>{errors.county}</Text>}

            <Text style={styles.label}>Sub-county</Text>
            <TextInput
              style={styles.input}
              value={values.subCounty}
              onChangeText={(t) => set('subCounty', t)}
              placeholder="e.g. Kathiani"
              placeholderTextColor="#7a7a7a"
            />

            <Text style={styles.label}>Ward / Location</Text>
            <TextInput
              style={styles.input}
              value={values.ward}
              onChangeText={(t) => set('ward', t)}
              placeholder="e.g. Mitaboni"
              placeholderTextColor="#7a7a7a"
            />
          </View>
        )}

        {/* ─── Step 4 — Farming ─────────────────────────────── */}
        {step === 3 && (
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <Ionicons name="leaf-outline" size={18} color="#107C10" />
              <Text style={styles.stepTitle}>What do you do?</Text>
            </View>

            <Text style={styles.label}>
              I am a… <Text style={styles.req}>*</Text>
            </Text>
            <View style={styles.pillWrap}>
              {ROLES.map((r) => {
                const selected = values.role === r.value;
                return (
                  <TouchableOpacity
                    key={r.value}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => set('role', r.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>
              Value chains you're involved in <Text style={styles.req}>*</Text>
            </Text>
            <Text style={styles.hint}>
              Pick everything that applies — you can change this later.
            </Text>
            {VALUE_CHAINS.map((grp) => (
              <View key={grp.group} style={styles.chainGroup}>
                <Text style={styles.chainGroupLabel}>{grp.group}</Text>
                <View style={styles.pillWrap}>
                  {grp.options.map((opt) => {
                    const on = values.valueChains.includes(opt);
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[styles.chip, on && styles.chipOn]}
                        onPress={() => toggleChain(opt)}
                        activeOpacity={0.8}
                      >
                        {on && (
                          <Ionicons
                            name="checkmark"
                            size={14}
                            color="#ffffff"
                            style={{ marginRight: 5 }}
                          />
                        )}
                        <Text style={[styles.chipText, on && styles.chipTextOn]}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
            {!!(errors.valueChains || errors.value_chains) && (
              <Text style={styles.fieldError}>
                {errors.valueChains || errors.value_chains}
              </Text>
            )}

            <Text style={styles.label}>Farm size (acres)</Text>
            <TextInput
              style={styles.input}
              value={values.acreage}
              onChangeText={(t) => set('acreage', t)}
              placeholder="e.g. 2.5"
              placeholderTextColor="#7a7a7a"
              keyboardType="decimal-pad"
            />

            <Text style={styles.label}>Group size</Text>
            <View style={styles.pillWrap}>
              {GROUP_SIZES.map((g) => {
                const selected = values.groupSize === g.value;
                return (
                  <TouchableOpacity
                    key={g.value}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => set('groupSize', selected ? '' : g.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Group / Cooperative name</Text>
            <Text style={styles.hint}>Optional — if you're enrolling as part of a group.</Text>
            <TextInput
              style={styles.input}
              value={values.groupName}
              onChangeText={(t) => set('groupName', t)}
              placeholder="e.g. Katumani Dairy Coop"
              placeholderTextColor="#7a7a7a"
            />
          </View>
        )}

        {/* ─── Step 5 — Preferences ─────────────────────────── */}
        {step === 4 && (
          <View style={styles.card}>
            <View style={styles.stepHeader}>
              <Ionicons name="options-outline" size={18} color="#107C10" />
              <Text style={styles.stepTitle}>Preferences</Text>
            </View>

            <Text style={styles.label}>Preferred language</Text>
            <View style={styles.pillWrap}>
              {LANGUAGES.map((lang) => {
                const selected = values.language === lang.value;
                return (
                  <TouchableOpacity
                    key={lang.value}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => set('language', lang.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {lang.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Preferred channel</Text>
            <View style={styles.pillWrap}>
              {CHANNELS.map((ch) => {
                const selected = values.channel === ch.value;
                return (
                  <TouchableOpacity
                    key={ch.value}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => set('channel', ch.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {ch.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.consentBlock}>
              <Pressable
                style={styles.checkRow}
                onPress={() => set('consentData', !values.consentData)}
              >
                <View
                  style={[
                    styles.checkbox,
                    values.consentData && styles.checkboxOn,
                    !!(errors.consentData || errors.consent_data) && styles.checkboxErr,
                  ]}
                >
                  {values.consentData && (
                    <Ionicons name="checkmark" size={14} color="#ffffff" />
                  )}
                </View>
                <Text style={styles.consentText}>
                  I agree to the <Text style={styles.linkText}>Terms of use</Text> and{' '}
                  <Text style={styles.linkText}>Privacy policy</Text>.
                </Text>
              </Pressable>
              {!!(errors.consentData || errors.consent_data) && (
                <Text style={styles.fieldError}>
                  {errors.consentData || errors.consent_data}
                </Text>
              )}

              <Pressable
                style={[styles.checkRow, { marginTop: 14 }]}
                onPress={() => set('consentUpdates', !values.consentUpdates)}
              >
                <View
                  style={[
                    styles.checkbox,
                    values.consentUpdates && styles.checkboxOn,
                  ]}
                >
                  {values.consentUpdates && (
                    <Ionicons name="checkmark" size={14} color="#ffffff" />
                  )}
                </View>
                <Text style={styles.consentText}>
                  Send me SMS reminders about new courses and field days.
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Navigation Buttons */}
        <View style={styles.actionsRow}>
          {step > 0 && (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={prev}
              disabled={busy}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={17} color="#e5e5e5" />
              <Text style={styles.backBtnText}>Back</Text>
            </TouchableOpacity>
          )}

          {step < STEPS.length - 1 ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={next}
              disabled={busy}
              activeOpacity={0.85}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>Continue</Text>
                  <Ionicons name="arrow-forward" size={17} color="#ffffff" />
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={submit}
              disabled={busy}
              activeOpacity={0.85}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#ffffff" />
                  <Text style={styles.primaryBtnText}>Create account</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Footer Switch to Login */}
        <View style={styles.switchRow}>
          <Text style={styles.switchPrompt}>Already have an account? </Text>
          <Pressable onPress={() => router.replace('/auth/login' as any)} hitSlop={8}>
            <Text style={styles.linkText}>Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* County Picker Modal */}
      <Modal
        visible={countyModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setCountyModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select County</Text>
              <TouchableOpacity
                onPress={() => setCountyModalOpen(false)}
                hitSlop={10}
              >
                <Ionicons name="close" size={22} color="#d4d4d4" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalSearch}
              value={countySearch}
              onChangeText={setCountySearch}
              placeholder="Search county…"
              placeholderTextColor="#7a7a7a"
              autoCorrect={false}
            />

            <FlatList
              data={filteredCounties}
              keyExtractor={(item) => item}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const selected = values.county === item;
                return (
                  <TouchableOpacity
                    style={[
                      styles.countyRow,
                      selected && styles.countyRowSelected,
                    ]}
                    onPress={() => {
                      set('county', item);
                      setCountyModalOpen(false);
                      setCountySearch('');
                    }}
                  >
                    <Text
                      style={[
                        styles.countyText,
                        selected && styles.countyTextSelected,
                      ]}
                    >
                      {item}
                    </Text>
                    {selected && (
                      <Ionicons name="checkmark" size={18} color="#107C10" />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121212',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  header: {
    marginBottom: 16,
  },
  title: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  subtitle: {
    color: '#8e8e8e',
    fontSize: 13,
    marginTop: 4,
  },
  progressSection: {
    marginBottom: 16,
  },
  progressTrack: {
    height: 4,
    backgroundColor: '#242424',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#107C10',
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepBadgeOn: {
    backgroundColor: '#107C10',
    borderColor: '#107C10',
  },
  stepBadgeCurrent: {
    borderColor: '#ffffff',
  },
  stepNum: {
    color: '#8e8e8e',
    fontSize: 11.5,
    fontWeight: '700',
  },
  stepNumOn: {
    color: '#ffffff',
  },
  stepLabel: {
    color: '#7a7a7a',
    fontSize: 11,
  },
  stepLabelOn: {
    color: '#e5e5e5',
    fontWeight: '600',
  },
  inlineStatus: {
    fontSize: 13,
    marginBottom: 12,
  },
  statusError: {
    color: '#ef4444',
  },
  statusMuted: {
    color: '#8e8e8e',
  },
  card: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 16,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  stepTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  label: {
    color: '#e5e5e5',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 5,
  },
  req: {
    color: '#ef4444',
  },
  hint: {
    color: '#8e8e8e',
    fontSize: 11.5,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 8,
    color: '#ffffff',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  inputError: {
    borderColor: '#ef4444',
  },
  fieldError: {
    color: '#ef4444',
    fontSize: 12,
    marginTop: 4,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 8,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  eyeBtn: {
    padding: 4,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  strengthBars: {
    flexDirection: 'row',
    flex: 1,
    gap: 4,
  },
  strengthBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectBtnText: {
    color: '#ffffff',
    fontSize: 14,
  },
  selectBtnPlaceholder: {
    color: '#7a7a7a',
    fontSize: 14,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillSelected: {
    backgroundColor: '#107C10',
    borderColor: '#107C10',
  },
  pillText: {
    color: '#d4d4d4',
    fontSize: 13,
  },
  pillTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  chainGroup: {
    marginTop: 8,
    marginBottom: 4,
  },
  chainGroupLabel: {
    color: '#8e8e8e',
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: {
    backgroundColor: '#107C10',
    borderColor: '#107C10',
  },
  chipText: {
    color: '#d4d4d4',
    fontSize: 12.5,
  },
  chipTextOn: {
    color: '#ffffff',
    fontWeight: '600',
  },
  consentBlock: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#242424',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxOn: {
    backgroundColor: '#107C10',
    borderColor: '#107C10',
  },
  checkboxErr: {
    borderColor: '#ef4444',
  },
  consentText: {
    flex: 1,
    color: '#d4d4d4',
    fontSize: 13,
    lineHeight: 19,
  },
  linkText: {
    color: '#107C10',
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#242424',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  backBtnText: {
    color: '#e5e5e5',
    fontSize: 14,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#107C10',
    borderRadius: 8,
    paddingVertical: 13,
    paddingHorizontal: 18,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  switchPrompt: {
    color: '#8e8e8e',
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#1e1e1e',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '78%',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  modalSearch: {
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 8,
    color: '#ffffff',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  countyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  countyRowSelected: {
    backgroundColor: '#242424',
    borderRadius: 6,
  },
  countyText: {
    color: '#e5e5e5',
    fontSize: 14,
  },
  countyTextSelected: {
    color: '#107C10',
    fontWeight: '600',
  },
});