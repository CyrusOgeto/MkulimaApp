import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, endpoints } from '../../api/client';

interface NotificationItem {
  id: string | number;
  title: string;
  message: string;
  created_at?: string;
  read?: boolean;
}

function extractNotifications(payload: any): NotificationItem[] {
  const raw = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.results)
    ? payload.results
    : Array.isArray(payload?.notifications)
    ? payload.notifications
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  return raw
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any, idx: number) => ({
      id: item.id ?? idx,
      title: String(item.title || item.heading || 'Notification'),
      message: String(item.message || item.body || item.text || ''),
      created_at: item.created_at || item.timestamp || '',
      read: Boolean(item.read ?? item.is_read ?? false),
    }));
}

function buildSignature(list: NotificationItem[]): string {
  return JSON.stringify(
    list.map((n) => [n.id, n.title, n.message, n.read, n.created_at])
  );
}

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [hasApiError, setHasApiError] = useState<boolean>(false);

  const lastSignatureRef = useRef<string>('');
  const controllerRef = useRef<AbortController | null>(null);

  const loadNotifications = useCallback(async (isManualRefresh = false) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    if (isManualRefresh) {
      setRefreshing(true);
    }

    const path =
      typeof (endpoints as any)?.notifications?.list === 'string'
        ? (endpoints as any).notifications.list
        : '/api/v1/notifications/';

    try {
      const payload = await api.get<any>(path, { signal: controller.signal });
      const parsed = extractNotifications(payload);
      const nextSig = buildSignature(parsed);

      setHasApiError(false);
      if (nextSig !== lastSignatureRef.current) {
        lastSignatureRef.current = nextSig;
        setNotifications(parsed);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      lastSignatureRef.current = '';
      setNotifications([]);
      setHasApiError(true);
    } finally {
      setLoading(false);
      if (isManualRefresh) {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadNotifications(false);

    const intervalId = setInterval(() => {
      void loadNotifications(false);
    }, 10000);

    return () => {
      clearInterval(intervalId);
      controllerRef.current?.abort();
    };
  }, [loadNotifications]);

  const handleRefresh = () => {
    void loadNotifications(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.75}
        >
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Notifications</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#107C10"
            colors={['#107C10']}
          />
        }
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#107C10" />
          </View>
        ) : hasApiError || notifications.length === 0 ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyText}>NO NOTIFICATIONS</Text>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {notifications.map((item) => (
              <View
                key={String(item.id)}
                style={[styles.card, !item.read && styles.unreadCard]}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  {!item.read && <View style={styles.unreadDot} />}
                </View>
                {item.message ? (
                  <Text style={styles.cardMessage}>{item.message}</Text>
                ) : null}
                {item.created_at ? (
                  <Text style={styles.cardTime}>{item.created_at}</Text>
                ) : null}
              </View>
            ))}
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
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 12 : 6,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
    backgroundColor: '#121212',
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: 32,
  },
  centerBox: {
    flex: 1,
    minHeight: 300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: '#a0a0a0',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1,
  },
  listWrap: {
    gap: 12,
  },
  card: {
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2c2c2c',
    padding: 14,
  },
  unreadCard: {
    borderColor: '#107C10',
    backgroundColor: '#242424',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#107C10',
  },
  cardMessage: {
    color: '#d0d0d0',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  cardTime: {
    color: '#888',
    fontSize: 11,
    marginTop: 8,
  },
});