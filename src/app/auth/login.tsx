import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, endpoints } from '../../api/client';

type ErrorKind = 'none' | 'credentials' | 'connection';

function classifyLoginError(error: any): ErrorKind {
  const status = error?.status ?? error?.response?.status;
  if (status === 400 || status === 401 || status === 403) {
    return 'credentials';
  }

  const msg = String(error?.message || '').toLowerCase();
  if (
    msg.includes('invalid') ||
    msg.includes('credentials') ||
    msg.includes('incorrect') ||
    msg.includes('unauthorized') ||
    msg.includes('401') ||
    msg.includes('400')
  ) {
    return 'credentials';
  }

  return 'connection';
}

export default function LoginScreen() {
  const { redirectTo, tab } = useLocalSearchParams<{
    redirectTo?: string;
    tab?: string;
  }>();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorKind, setErrorKind] = useState<ErrorKind>('none');

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (redirectTo) {
      router.replace({
        pathname: redirectTo as any,
        params: tab ? { tab } : undefined,
      });
    } else {
      router.replace('/');
    }
  };

  const handleSignOut = async () => {
    setErrorKind('none');
    setLoading(true);
    try {
      await Promise.all([
        SecureStore.deleteItemAsync('userToken'),
        SecureStore.deleteItemAsync('userName'),
      ]);
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    setErrorKind('none');

    if (!identifier.trim() || !password) {
      setErrorKind('credentials');
      return;
    }

    setLoading(true);

    try {
      const data = await api.post<any>(
        endpoints.auth.login,
        {
          identifier: identifier.trim(),
          password,
        },
        { auth: false }
      );

      // 1. SAVE THE TOKEN
      const token =
        data?.access ||
        data?.token ||
        data?.key ||
        data?.access_token ||
        data?.auth_token ||
        data?.data?.access ||
        data?.data?.token ||
        data?.data?.key ||
        data?.tokens?.access ||
        '';

      if (!token) {
        console.warn(
          'Login succeeded but no token found in payload:',
          data && typeof data === 'object' ? Object.keys(data) : typeof data,
          data
        );
        throw new Error(
          'Login succeeded, but no authentication token was returned.'
        );
      }

      await SecureStore.setItemAsync('userToken', String(token));

      // 2. SAVE THE USER'S NAME
      const userName = data?.user?.first_name
        ? `${data.user.first_name} ${data.user.last_name || ''}`.trim()
        : data?.user?.name || data?.name || data?.username || 'User';

      await SecureStore.setItemAsync('userName', String(userName));

      // 3. Navigate back to the course curriculum tab if provided, otherwise home
      if (redirectTo) {
        router.replace({
          pathname: redirectTo as any,
          params: tab ? { tab } : undefined,
        });
      } else {
        router.replace('/');
      }
    } catch (error: any) {
      setErrorKind(classifyLoginError(error));
    } finally {
      setLoading(false);
    }
  };

  const inlineErrorText =
    errorKind === 'credentials'
      ? 'Invalid credentials'
      : errorKind === 'connection'
      ? "couldn't connect"
      : '';

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            disabled={loading}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={22} color="#fff" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          {/* Logo and Header */}
          <View style={styles.header}>
            <Image
              source={require('../../../assets/images/kalro.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>
              Sign in to continue your training and access your badges.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {/* Identifier Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email or Phone</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="mail-outline"
                  size={20}
                  color="#888"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com or 07XX XXX XXX"
                  placeholderTextColor="#666"
                  value={identifier}
                  onChangeText={(text) => {
                    setIdentifier(text);
                    if (errorKind !== 'none') setErrorKind('none');
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!loading}
                />
              </View>
            </View>

            {/* Password Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color="#888"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor="#666"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (errorKind !== 'none') setErrorKind('none');
                  }}
                  secureTextEntry={!showPassword}
                  editable={!loading}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color="#888"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Inline Status + Forgot Password */}
            <View style={styles.statusRow}>
              <Text
                style={[
                  styles.inlineStatusText,
                  errorKind === 'credentials'
                    ? styles.errorStatusText
                    : styles.connectionStatusText,
                ]}
              >
                {inlineErrorText}
              </Text>
              <TouchableOpacity style={styles.forgotPassword}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[
                styles.loginButton,
                loading && styles.loginButtonDisabled,
              ]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.loginButtonText}>Sign In</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color="#fff"
                    style={{ marginLeft: 8 }}
                  />
                </>
              )}
            </TouchableOpacity>

            {/* Sign Out Button */}
            <TouchableOpacity
              style={[
                styles.signOutButton,
                loading && styles.loginButtonDisabled,
              ]}
              onPress={handleSignOut}
              disabled={loading}
              activeOpacity={0.75}
            >
              <Text style={styles.signOutButtonText}>Sign Out</Text>
            </TouchableOpacity>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>New to KALRO Mkulima?</Text>
            <TouchableOpacity
              onPress={() => router.push('/auth/signup' as any)}
              disabled={loading}
              activeOpacity={0.7}
            >
              <Text style={styles.footerLink}> Create a free account</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  keyboardView: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 12 : 4,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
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
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  header: {
    marginBottom: 32,
    alignItems: 'center',
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: 24,
    borderRadius: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#a0a0a0',
    lineHeight: 22,
    textAlign: 'center',
  },
  form: {
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    color: '#e0e0e0',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    paddingHorizontal: 16,
    height: 56,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
  },
  eyeIcon: {
    padding: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  inlineStatusText: {
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
    marginRight: 12,
  },
  errorStatusText: {
    color: '#ff4d4d',
  },
  connectionStatusText: {
    color: '#a0a0a0',
  },
  forgotPassword: {
    alignSelf: 'flex-end',
  },
  forgotText: {
    color: '#107C10',
    fontSize: 14,
    fontWeight: '600',
  },
  loginButton: {
    backgroundColor: '#107C10',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 12,
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  signOutButton: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    borderRadius: 12,
    marginTop: 12,
  },
  signOutButtonText: {
    color: '#c7c7c7',
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 'auto',
    paddingBottom: 24,
  },
  footerText: {
    color: '#a0a0a0',
    fontSize: 14,
  },
  footerLink: {
    color: '#107C10',
    fontSize: 14,
    fontWeight: 'bold',
  },
});