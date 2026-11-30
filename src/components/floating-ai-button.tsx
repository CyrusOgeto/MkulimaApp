import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  Platform,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const BUTTON_SIZE = 52;
const MARGIN = 12;

interface FloatingAiButtonProps {
  onPress?: () => void;
}

export function FloatingAiButton({ onPress }: FloatingAiButtonProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = Dimensions.get('window');

  const minX = MARGIN;
  const maxX = Math.max(minX, width - BUTTON_SIZE - MARGIN);
  const minY = Math.max(insets.top + MARGIN, MARGIN);
  const maxY = Math.max(
    minY,
    height - Math.max(insets.bottom, MARGIN) - BUTTON_SIZE - 72
  );

  const clamp = (val: number, min: number, max: number) =>
    Math.min(Math.max(val, min), max);

  const pan = useRef(
    new Animated.ValueXY({
      x: maxX,
      y: clamp(height * 0.68, minY, maxY),
    })
  ).current;

  const startPos = useRef({ x: maxX, y: clamp(height * 0.68, minY, maxY) });
  const movedDistance = useRef(0);

  const openAi = () => {
    if (onPress) {
      onPress();
      return;
    }
    router.push('/(tabs)/AI' as any);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4,
      onPanResponderGrant: () => {
        movedDistance.current = 0;
        pan.stopAnimation((current) => {
          startPos.current = { x: current.x, y: current.y };
        });
      },
      onPanResponderMove: (_, gestureState) => {
        movedDistance.current = Math.max(
          movedDistance.current,
          Math.hypot(gestureState.dx, gestureState.dy)
        );
        const nextX = clamp(startPos.current.x + gestureState.dx, minX, maxX);
        const nextY = clamp(startPos.current.y + gestureState.dy, minY, maxY);
        pan.setValue({ x: nextX, y: nextY });
      },
      onPanResponderRelease: () => {
        pan.stopAnimation((current) => {
          const snappedX = clamp(current.x, minX, maxX);
          const snappedY = clamp(current.y, minY, maxY);
          startPos.current = { x: snappedX, y: snappedY };
          Animated.spring(pan, {
            toValue: { x: snappedX, y: snappedY },
            useNativeDriver: false,
            friction: 7,
            tension: 120,
          }).start();
        });

        if (movedDistance.current < 8) {
          openAi();
        }
      },
    })
  ).current;

  return (
    <Animated.View
      style={[
        styles.fabWrapper,
        {
          transform: [{ translateX: pan.x }, { translateY: pan.y }],
        },
      ]}
      {...panResponder.panHandlers}
    >
      <TouchableOpacity
        style={styles.fab}
        onPress={openAi}
        activeOpacity={0.8}
        accessibilityLabel="Open AI Assistant"
      >
        <Ionicons name="sparkles" size={22} color="#ffffff" />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fabWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 50,
  },
  fab: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      android: {
        elevation: 8,
      },
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 6,
      },
    }),
  },
});