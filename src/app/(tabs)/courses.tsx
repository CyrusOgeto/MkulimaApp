import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Importing from your Data folder
import { Course, fetchCourses } from '../../../Data/coursedata';

export default function CoursesScreen() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const data = await fetchCourses();
      setCourses(data);
      setLoading(false);
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  // Split data for the different sections
  const featuredCourse = courses[0];
  const gameDeals = courses.slice(1, 4); 
  const newGames = courses.slice(4, 8);  

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image 
              source={require('../../../assets/images/kalro.png')} 
              style={styles.avatar} 
            />
            <Text style={styles.headerTitle}>Courses</Text>
          </View>
          
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.iconButton}>
              <Ionicons name="heart-outline" size={22} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton}>
              <Ionicons name="search" size={22} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Hero Carousel */}
        {featuredCourse && (
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            style={styles.heroScrollView}
            contentContainerStyle={styles.heroScrollContent}
          >
            {/* Main Hero Card */}
            <TouchableOpacity 
              style={styles.heroCard}
              activeOpacity={0.8}
              onPress={() => router.push(`/course/${featuredCourse.slug}`)}
            >
              <Image 
                source={featuredCourse.image ? { uri: featuredCourse.image } : require('../../../assets/images/picha.jpg')} 
                style={styles.heroImage} 
              />
              <View style={styles.heroTextContainer}>
                <Text style={styles.heroTitle}>{featuredCourse.title}</Text>
                <Text style={styles.heroSubtitle}>Start learning today</Text>
              </View>
            </TouchableOpacity>

            {/* Secondary Hero Card (Peeking in) */}
            {courses[1] && (
              <TouchableOpacity 
                style={styles.heroCard}
                activeOpacity={0.8}
                onPress={() => router.push(`/course/${courses[1].slug}`)}
              >
                <Image 
                  source={courses[1].image ? { uri: courses[1].image } : require('../../../assets/images/picha.jpg')} 
                  style={styles.heroImage} 
                />
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

        {/* Section: Popular Courses */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Popular Courses</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        </View>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
          {gameDeals.map((course) => (
            <TouchableOpacity 
              key={course.id} 
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => router.push(`/course/${course.slug}`)}
            >
              <View style={styles.imageContainer}>
                <Image 
                  source={course.image ? { uri: course.image } : require('../../../assets/images/picha.jpg')} 
                  style={styles.cardImage} 
                />
                {/* Level Badge */}
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{course.level_label}</Text>
                </View>
              </View>
              
              <View style={styles.cardFooter}>
                <View style={styles.statRow}>
                  <Ionicons name="star" size={14} color="#FFD700" />
                  <Text style={styles.statText}>{course.rating}</Text>
                  <Text style={styles.statDivider}>•</Text>
                  <Text style={styles.statText}>{course.lessons} Lessons</Text>
                </View>
                <Text style={styles.priceText}>{course.hours} Hr{course.hours !== 1 ? 's' : ''}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Section: New Courses */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>New Courses</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
          {newGames.map((course) => (
            <TouchableOpacity 
              key={course.id} 
              style={styles.card}
              activeOpacity={0.8}
              onPress={() => router.push(`/course/${course.slug}`)}
            >
              <View style={styles.imageContainer}>
                <Image 
                  source={course.image ? { uri: course.image } : require('../../../assets/images/picha.jpg')} 
                  style={styles.cardImage} 
                />
              </View>
              
              <View style={styles.cardFooter}>
                <Text style={styles.newCourseTitle} numberOfLines={1}>{course.title}</Text>
                <Text style={styles.newCourseSub}>{course.subject_label}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingTop: Platform.OS === 'android' ? 40 : 10,
    paddingBottom: 20, 
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 12,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerRight: {
    flexDirection: 'row',
  },
  iconButton: {
    backgroundColor: '#2a2a2a',
    padding: 10,
    borderRadius: 12,
    marginLeft: 10,
  },
  heroScrollView: {
    marginBottom: 30,
  },
  heroScrollContent: {
    paddingHorizontal: 16,
  },
  heroCard: {
    width: 340,
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroTextContainer: {
    position: 'absolute',
    bottom: 16,
    left: 16,
  },
  heroTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  heroSubtitle: {
    color: '#d1d1d1',
    fontSize: 14,
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 5,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  seeAllText: {
    color: '#a0a0a0',
    fontSize: 14,
    fontWeight: '600',
  },
  horizontalScroll: {
    paddingHorizontal: 16,
    marginBottom: 30,
  },
  card: {
    width: 160,
    marginRight: 12,
    backgroundColor: '#1e1e1e',
    borderRadius: 8,
    overflow: 'hidden',
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 160,
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFD700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeText: {
    color: '#000',
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  cardFooter: {
    padding: 12,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  statText: {
    color: '#a0a0a0',
    fontSize: 12,
    marginLeft: 4,
  },
  statDivider: {
    color: '#a0a0a0',
    fontSize: 12,
    marginHorizontal: 6,
  },
  priceText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: 'bold',
  },
  newCourseTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  newCourseSub: {
    color: '#a0a0a0',
    fontSize: 12,
  },
});