import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Course } from '../../../Data/coursedata';

export default function CourseDetailScreen() {
  const { slug } = useLocalSearchParams();
  
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchCourseDetail() {
      if (!slug) return;
      
      try {
        const response = await fetch(`https://mkulima.kalro.org/api/v1/courses/${slug}/`);
        
        if (!response.ok) {
          throw new Error('Failed to load course details');
        }
        
        const data = await response.json();
        setCourse(data);
      } catch (err: any) {
        setError(err.message || 'Something went wrong');
      } finally {
        setLoading(false);
      }
    }

    fetchCourseDetail();
  }, [slug]);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#107C10" />
      </View>
    );
  }

  if (error || !course) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorText}>{error || 'Course not found'}</Text>
        <TouchableOpacity style={styles.backButtonError} onPress={() => router.back()}>
          <Text style={styles.backButtonErrorText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.heroContainer}>
          <Image 
            source={
              course.image 
                ? { uri: course.image } 
                : require('../../../assets/images/picha.jpg')
            } 
            style={styles.heroImage} 
          />
          
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.contentContainer}>
          <Text style={styles.title}>{course.title}</Text>

          <View style={styles.chipRow}>
            <View style={styles.chip}>
              <Ionicons name="cellular-outline" size={14} color="#107C10" />
              <Text style={styles.chipText}>{course.level_label}</Text>
            </View>
            <View style={styles.chip}>
              <Ionicons name="time-outline" size={14} color="#107C10" />
              <Text style={styles.chipText}>{course.hours} Hour{course.hours !== 1 ? 's' : ''}</Text>
            </View>
            <View style={styles.chip}>
              <Ionicons name="star" size={14} color="#FFD700" />
              <Text style={styles.chipText}>{course.rating} ({course.reviews})</Text>
            </View>
          </View>

          <Text style={styles.sectionHeading}>About this course</Text>
          <Text style={styles.summary}>{course.summary}</Text>

          <Text style={styles.sectionHeading}>Curriculum</Text>
          <View style={styles.curriculumBox}>
            <Ionicons name="book-outline" size={24} color="#888" />
            <Text style={styles.curriculumText}>
              This course contains {course.lessons} lessons. 
              (Lessons integration coming soon).
            </Text>
          </View>

        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.startButton}>
          <Text style={styles.startButtonText}>Start Learning</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#121212',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 100, 
  },
  heroContainer: {
    width: '100%',
    height: 300,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 40,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 20,
  },
  contentContainer: {
    padding: 20,
  },
  title: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
  },
  chipText: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeading: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
    marginTop: 10,
  },
  summary: {
    color: '#a0a0a0',
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 24,
  },
  curriculumBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  curriculumText: {
    color: '#a0a0a0',
    fontSize: 14,
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#121212',
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  startButton: {
    backgroundColor: '#107C10',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  startButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  errorText: {
    color: '#ff4d4d',
    fontSize: 18,
    marginBottom: 20,
  },
  backButtonError: {
    backgroundColor: '#333',
    padding: 12,
    borderRadius: 8,
  },
  backButtonErrorText: {
    color: '#fff',
    fontWeight: 'bold',
  }
});