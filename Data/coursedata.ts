// src/coursedata.ts

export interface Course {
  id: string;
  slug: string;
  title: string;
  summary: string;
  subject: string;
  subject_label: string;
  level: string;
  level_label: string;
  rating: string;
  reviews: number;
  hours: number;
  lessons: number;
  badge: boolean;
  popular: boolean;
  image: string;
  alt: string;
  updated_source_date: string | null;
  href: string;
}

// 1. The 5 Hardcoded Fallback Courses
export const FALLBACK_COURSES: Course[] = [
  {
    id: "bff72fe9-99fa-4c2d-86b8-856a5a2ac535",
    slug: "chicken-farming",
    title: "Chicken Farming",
    summary: "The Chicken Farming course provides farmers, extension officers, and agripreneurs with practical knowledge and skills to establish and manage sustainable and profitable poultry enterprises.",
    subject: "livestock",
    subject_label: "Livestock",
    level: "beginner",
    level_label: "Beginner",
    rating: "4.9",
    reviews: 0,
    hours: 1,
    lessons: 3,
    badge: true,
    popular: true,
    image: "https://mkulima.kalro.org/media/courses/images/Chicken_KALRO.png",
    alt: "Chicken",
    updated_source_date: null,
    href: "/courses/chicken-farming"
  },
  {
    id: "200044ac-e2de-4f76-bbf3-88f549657213",
    slug: "beef-farming",
    title: "Beef Farming",
    summary: "The KALRO Climate-Smart Beef Cattle Production & Enterprise Management Course provides livestock farmers, feedlot operators, and agricultural extension practitioners with practical, evidence-based skills in modern beef production.",
    subject: "livestock",
    subject_label: "Livestock",
    level: "beginner",
    level_label: "Beginner",
    rating: "4.8",
    reviews: 0,
    hours: 1,
    lessons: 2,
    badge: true,
    popular: true,
    image: "https://mkulima.kalro.org/media/courses/images/beef.png",
    alt: "Beef",
    updated_source_date: null,
    href: "/courses/beef-farming"
  },
  {
    id: "25c14977-c4c4-4f32-acda-777263e88700",
    slug: "soil-management",
    title: "Soil Management",
    summary: "Comprehensive guide on soil sampling, laboratory analysis interpretation, acid soil liming, organic and inorganic soil amendments, and erosion control.",
    subject: "natural",
    subject_label: "Natural Resource Management",
    level: "beginner",
    level_label: "Beginner",
    rating: "4.4",
    reviews: 0,
    hours: 1,
    lessons: 5,
    badge: true,
    popular: true,
    image: "https://mkulima.kalro.org/media/courses/images/Overview_Soil.png",
    alt: "Soil",
    updated_source_date: null,
    href: "/courses/soil-management"
  },
  {
    id: "a6ef59f7-bf4d-4ec0-82a0-aafb6f4980e9",
    slug: "common-beans-farming",
    title: "Common Beans Farming",
    summary: "Step-by-step practical guide on cultivating high-yield, disease-resistant common beans, field management, integrated pest control, and post-harvest handling.",
    subject: "crops",
    subject_label: "Crops",
    level: "beginner",
    level_label: "Beginner",
    rating: "4.0",
    reviews: 0,
    hours: 1,
    lessons: 2,
    badge: true,
    popular: true,
    image: "https://mkulima.kalro.org/media/courses/images/Overview_bean.png",
    alt: "Beans",
    updated_source_date: null,
    href: "/courses/common-beans-farming"
  },
  {
    id: "8dc7d69d-181b-419d-9846-47f0f2d3f307",
    slug: "dairy-farming-increased-milk",
    title: "Dairy Farming",
    summary: "Comprehensive guide on dairy breed selection, zero-grazing housing, feed and fodder production, herd health, and hygienic milk handling.",
    subject: "livestock",
    subject_label: "Livestock",
    level: "beginner",
    level_label: "Beginner",
    rating: "4.0",
    reviews: 0,
    hours: 1,
    lessons: 3,
    badge: true,
    popular: true,
    image: "https://mkulima.kalro.org/media/courses/images/Dairy_Cattle.png",
    alt: "Dairy",
    updated_source_date: null,
    href: "/courses/dairy-farming-increased-milk"
  }
];

// 2. The Fetch Function
// Call this in your component. If the API fails, it returns the 5 hardcoded courses above.
export async function fetchCourses(): Promise<Course[]> {
  try {
    const response = await fetch('https://mkulima.kalro.org/api/v1/courses/');
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Check if the data has the results array
    if (data && data.results && Array.isArray(data.results)) {
      return data.results;
    }
    
    return FALLBACK_COURSES;
  } catch (error) {
    console.warn('Failed to fetch courses from API, using fallback data:', error);
    return FALLBACK_COURSES; // Fallback if offline or API is down
  }
}