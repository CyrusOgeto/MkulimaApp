import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const KALRO_LOGO = require('../../../assets/images/kalro.png');
const AI_ENDPOINT = 'https://mkulima.kalro.org/api/v1/ai/chat/';
const NO_CONNECTION_MSG = 'no connection to kalro servers';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  bullets?: string[];
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

async function queryKalroAi(
  prompt: string
): Promise<{ text: string; bullets?: string[] }> {
  try {
    const response = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ message: prompt }),
    });

    if (!response.ok) {
      return { text: NO_CONNECTION_MSG };
    }

    const data = await response.json();
    const replyText =
      typeof data?.reply === 'string'
        ? data.reply
        : typeof data?.response === 'string'
        ? data.response
        : typeof data?.answer === 'string'
        ? data.answer
        : typeof data?.message === 'string'
        ? data.message
        : '';

    if (!replyText.trim()) {
      return { text: NO_CONNECTION_MSG };
    }

    return {
      text: replyText.trim(),
      bullets: Array.isArray(data?.bullets)
        ? data.bullets.filter((item: unknown): item is string => typeof item === 'string')
        : undefined,
    };
  } catch {
    return { text: NO_CONNECTION_MSG };
  }
}

export default function AiScreen() {
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const greeting = useMemo(() => getGreeting(), []);

  const sendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: trimmed,
    };

    setIsSending(true);
    setInput('');
    setMessages((prev) => [...prev, userMsg]);

    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });

    const reply = await queryKalroAi(trimmed);
    const assistantMsg: ChatMessage = {
      id: `${Date.now()}-a`,
      role: 'assistant',
      text: reply.text,
      bullets: reply.bullets,
    };

    setMessages((prev) => [...prev, assistantMsg]);
    setIsSending(false);

    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  };

  const handleCopyFeedback = (id: string) => {
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1200);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topLogoCircle}>
          <Image
            source={KALRO_LOGO}
            style={styles.topLogoImage}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.headerTitle}>Mkulima AI</Text>

        <View style={styles.topRightSpacer} />
      </View>

      {/* Center Empty State or Chat Thread */}
      {messages.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.logoFrame}>
            <Image
              source={KALRO_LOGO}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.greetingText}>{greeting}, Mkulima</Text>
          <Text style={styles.greetingSub}>
            Ask about crops, livestock, soil, or ward weather
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.threadContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            if (item.role === 'user') {
              return (
                <View style={styles.userRow}>
                  <View style={styles.userBubble}>
                    <Text style={styles.userText}>{item.text}</Text>
                  </View>
                </View>
              );
            }

            return (
              <View style={styles.assistantBlock}>
                <Text style={styles.assistantText}>{item.text}</Text>

                {item.bullets && item.bullets.length > 0 && (
                  <View style={styles.bulletList}>
                    {item.bullets.map((b, idx) => (
                      <View key={idx} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>•</Text>
                        <Text style={styles.bulletText}>{b}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    onPress={() => handleCopyFeedback(item.id)}
                    hitSlop={8}
                    style={styles.actionIcon}
                  >
                    <Ionicons
                      name={
                        copiedId === item.id
                          ? 'checkmark-outline'
                          : 'copy-outline'
                      }
                      size={15}
                      color={copiedId === item.id ? '#107C10' : '#7a7a7a'}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity hitSlop={8} style={styles.actionIcon}>
                    <Ionicons
                      name="thumbs-up-outline"
                      size={15}
                      color="#7a7a7a"
                    />
                  </TouchableOpacity>
                  <TouchableOpacity hitSlop={8} style={styles.actionIcon}>
                    <Ionicons
                      name="thumbs-down-outline"
                      size={15}
                      color="#7a7a7a"
                    />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Bottom Composer Card */}
      <View style={styles.composerOuter}>
        <View style={styles.composerCard}>
          <TextInput
            style={styles.composerInput}
            value={input}
            onChangeText={setInput}
            placeholder="How can I help you today?"
            placeholderTextColor="#7a7a7a"
            multiline
            maxLength={600}
            returnKeyType="send"
            onSubmitEditing={() => sendPrompt(input)}
          />

          <View style={styles.composerFooter}>
            <TouchableOpacity
              style={[
                styles.sendActionBtn,
                (!input.trim() || isSending) && styles.sendActionBtnIdle,
              ]}
              disabled={!input.trim() || isSending}
              onPress={() => sendPrompt(input)}
              activeOpacity={0.85}
              accessibilityLabel="Send message"
            >
              <Ionicons name="paper-plane" size={17} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121212',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  topLogoCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
  },
  topLogoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  topRightSpacer: {
    width: 46,
    height: 46,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 24,
  },
  logoFrame: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    padding: 10,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
  },
  greetingText: {
    color: '#ffffff',
    fontSize: 23,
    fontWeight: '600',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  greetingSub: {
    color: '#7a7a7a',
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
  },
  threadContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 18,
  },
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    borderRadius: 16,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userText: {
    color: '#f2f2f2',
    fontSize: 14,
    lineHeight: 20,
  },
  assistantBlock: {
    paddingRight: 10,
  },
  assistantText: {
    color: '#e5e5e5',
    fontSize: 14.5,
    lineHeight: 21,
  },
  bulletList: {
    marginTop: 10,
    gap: 6,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 4,
  },
  bulletDot: {
    color: '#107C10',
    fontSize: 15,
    lineHeight: 20,
    marginRight: 8,
    fontWeight: '700',
  },
  bulletText: {
    flex: 1,
    color: '#d4d4d4',
    fontSize: 14,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 14,
  },
  actionIcon: {
    paddingVertical: 2,
  },
  composerOuter: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 4,
    backgroundColor: '#121212',
  },
  composerCard: {
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#242424',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
  },
  composerInput: {
    color: '#ffffff',
    fontSize: 14.5,
    minHeight: 38,
    maxHeight: 100,
    paddingTop: 2,
    paddingBottom: 8,
  },
  composerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 2,
  },
  sendActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#107C10',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendActionBtnIdle: {
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: '#3a3a3a',
  },
});