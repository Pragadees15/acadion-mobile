import React, {useCallback, useEffect, useMemo, useState, memo} from 'react';
import {FlatList, RefreshControl, ScrollView, useWindowDimensions, View, Pressable, StatusBar} from 'react-native';
import {Text, useTheme, Surface, Chip, Badge, Snackbar} from 'react-native-paper';
import Animated, {FadeInDown, FadeInUp, SlideInRight} from 'react-native-reanimated';
import {AppHeader, DecorBackground, GlassCard, OfflineIndicator} from '@components';
import {useOptimizedCourseQuery, useOptimizedRefresh} from '@state/query/optimizedHooks';
import {toRelativeTime} from '@utils/time';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
} from '../../utils';
import {colors, spacing, borderRadius, typography} from '../../theme/designSystem';
import {
  BookOpen,
  Users,
  Target,
  Calendar,
  Clock,
  MapPin,
  GraduationCap,
  Hash,
  Award,
  TrendingUp,
  Loader,
} from 'lucide-react-native';

type AnyObject = Record<string, any>;

// Spinning Loader Component using lucide-react-native

function getField(course: AnyObject, keys: string[], fallback?: any) {
  for (const k of keys) {
    const v = course[k as keyof AnyObject];
    if (v !== undefined && v !== null && `${v}`.trim() !== '') return v;
  }
  return fallback;
}

// Memoized Course Card Component - Space Optimized Layout
const CourseCard = memo(({ course, index }: { course: AnyObject; index: number }) => {
  const courseTitle = getField(course, ['courseTitle', 'title', 'name'], '-');
  const courseCode = getField(course, ['courseCode', 'code'], '-');
  const courseType = getField(course, ['courseType', 'type', 'courseCategory', 'category'], 'Theory');
  const courseCredit = Number(getField(course, ['courseCredit', 'credit'], NaN));
  const facultyRaw = getField(course, ['courseFaculty', 'faculty', 'instructor', 'staff'], '-');
  const faculty = String(facultyRaw).split('(')[0].trim() || '-';
  const slotRaw = getField(course, ['courseSlot', 'slot'], '-');
  const slot = Array.isArray(slotRaw) ? slotRaw.join(' , ') : String(slotRaw);
  const classRoom = getField(course, ['classRoom', 'courseRoomNo', 'room', 'roomNo'], '-');

  const isPracticalBySlot = (() => {
    const slotString = Array.isArray(slotRaw) ? String(slotRaw[0] ?? '').trim() : String(slotRaw).trim();
    const startsWith = slotString.charAt(0).toUpperCase();
    return startsWith === 'P' || startsWith === 'L';
  })();
  const accentColor = isPracticalBySlot ? '#34D399' : '#60A5FA';

  return (
    <Animated.View 
      entering={FadeInDown.delay(index * 50)}
      accessibilityRole="button"
      accessibilityLabel={`Course: ${courseTitle}`}
      accessibilityHint="Tap to view course details"
    >
      <View style={{flex: 1}}>
        <View style={{
          backgroundColor: 'rgba(28, 28, 30, 0.8)',
          borderRadius: 16,
        }}>
          {/* Outer subtle border */}
          <View style={{
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.12)',
            borderRadius: 16,
          }}>
            {/* Inner hairline border for layered look */}
            <View style={{
              borderWidth: 0.5,
              borderColor: 'rgba(255, 255, 255, 0.08)',
              borderRadius: 16,
            }}>
          <View style={{padding: 16, flex: 1, justifyContent: 'space-between'}}>
            {/* Header Section */}
            <View>
              {/* Course Code, Type and Credits */}
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  flex: 1,
                }}>
                  <View style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    borderRadius: 8,
                    padding: 6,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.15)',
                  }}>
                    <BookOpen size={16} color="#FFFFFF" />
                  </View>
                  <Text style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: '#FFFFFF',
                    flex: 1,
                    letterSpacing: -0.2,
                  }} numberOfLines={1}>
                    {courseCode}
                  </Text>
                </View>
                
                <View style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.15)',
                }}>
                  <Text style={{
                    color: '#FFFFFF',
                    fontWeight: '600',
                    fontSize: 11,
                    letterSpacing: 0.2,
                  }}>
                    {courseType}
                  </Text>
                </View>
              </View>

              {/* Course Title */}
              <Text style={{
                fontSize: 15,
                fontWeight: '600',
                color: '#FFFFFF',
                lineHeight: 20,
                marginBottom: 16,
                letterSpacing: -0.1,
              }} numberOfLines={2}>
                {courseTitle}
              </Text>
            </View>

            {/* Apple-Style Details Section */}
            <View style={{
              gap: 8,
            }}>
              {/* Time Slot */}
              <View style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 4,
                }}>
                  <Clock size={12} color="#FFFFFF" style={{marginRight: 6}} />
                  <Text style={{
                    color: 'rgba(255, 255, 255, 0.7)',
                    fontWeight: '600',
                    fontSize: 10,
                    letterSpacing: 0.5,
                  }}>
                    TIME SLOT
                  </Text>
                </View>
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '600',
                  fontSize: 12,
                  letterSpacing: -0.1,
                }} numberOfLines={1}>
                  {slot}
                </Text>
              </View>

              {/* Room */}
              <View style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 4,
                }}>
                  <MapPin size={12} color="#FFFFFF" style={{marginRight: 6}} />
                  <Text style={{
                    color: 'rgba(255, 255, 255, 0.7)',
                    fontWeight: '600',
                    fontSize: 10,
                    letterSpacing: 0.5,
                  }}>
                    CLASSROOM
                  </Text>
                </View>
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '600',
                  fontSize: 12,
                  letterSpacing: -0.1,
                }} numberOfLines={1}>
                  {classRoom}
                </Text>
              </View>

              {/* Faculty */}
              <View style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 4,
                }}>
                  <Users size={12} color="#FFFFFF" style={{marginRight: 6}} />
                  <Text style={{
                    color: 'rgba(255, 255, 255, 0.7)',
                    fontWeight: '600',
                    fontSize: 10,
                    letterSpacing: 0.5,
                  }}>
                    FACULTY
                  </Text>
                </View>
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '600',
                  fontSize: 12,
                  letterSpacing: -0.1,
                }} numberOfLines={1}>
                  {faculty}
                </Text>
              </View>

              {/* Credits - Highlighted */}
              {!Number.isNaN(courseCredit) && (
                <View style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                }}>
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginBottom: 6,
                  }}>
                    <Award size={14} color="#FFFFFF" style={{marginRight: 6}} />
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontWeight: '700',
                      fontSize: 10,
                      letterSpacing: 0.5,
                    }}>
                      CREDITS
                    </Text>
                  </View>
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '800',
                      fontSize: 18,
                      marginRight: 6,
                      letterSpacing: -0.3,
                    }}>
                      {courseCredit}
                    </Text>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontWeight: '600',
                      fontSize: 12,
                      letterSpacing: -0.1,
                    }}>
                      Credit{courseCredit !== 1 ? 's' : ''}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
            </View>
          </View>
        </View>
      </View>
    </Animated.View>
  );
});

export default function CoursesScreen(): React.JSX.Element {
  const theme = useTheme();
  const networkState = useNetworkState();
  const { refreshQuery } = useOptimizedRefresh();
  const courseQ = useOptimizedCourseQuery();
  const [items, setItems] = useState<AnyObject[]>([]);
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const {width} = useWindowDimensions();
  // Keep relative time labels fresh every minute
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelativeNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  // Removed custom LoadingState; rely on query isFetching instead

  // Enhanced refresh handler with offline checks and error handling
  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      console.log('[Courses] Skipping refresh - offline');
      setSnackMsg('You\'re offline. Connect to the internet to refresh data.');
      setSnackVisible(true);
      return;
    }

    try {
      await refreshQuery('optimized_course', true);
      // Defer any success feedback until data likely rendered (no explicit toast here)
      try {
        const prev = courseQ.lastUpdated as number | undefined;
        const start = Date.now();
        while (courseQ.isFetching && (Date.now() - start < 1200)) { await new Promise(r => setTimeout(r, 100)); }
        if (prev === courseQ.lastUpdated) { await new Promise(r => setTimeout(r, 150)); }
      } catch {}
    } catch (error) {
      const appError = categorizeError(error, 'CoursesRefresh');
      const errorMessage = getErrorMessage(appError);
      setSnackMsg(errorMessage);
      setSnackVisible(true);
      logError(appError);
    }
  }, [networkState.isConnected, refreshQuery]);

  useEffect(() => { setItems((courseQ.data as AnyObject[]) || []); }, [courseQ.data]);

  const list = useMemo(() => items ?? [], [items]);

  const numColumns = useMemo(() => {
    if (width >= 1400) return 5; // xxl
    if (width >= 1200) return 4; // xl
    if (width >= 900) return 3; // lg
    if (width >= 600) return 2; // md
    return 1; // sm
  }, [width]);

  // Split lists (memoized) and calculate statistics
  const { theoryList, practicalList } = useMemo(() => {
    const theory: AnyObject[] = [];
    const practical: AnyObject[] = [];
    for (const item of list) {
      const slotVal = getField(item, ['courseSlot', 'slot'], '');
      const slotString = Array.isArray(slotVal) ? String(slotVal[0] ?? '').trim() : String(slotVal).trim();
      const startsWith = slotString.charAt(0).toUpperCase();
      if (startsWith === 'P' || startsWith === 'L') {
        practical.push(item);
      } else {
        theory.push(item);
      }
    }
    return { theoryList: theory, practicalList: practical };
  }, [list]);

  const totalCourses = list.length;
  const theoryCourses = theoryList.length;
  const practicalCourses = practicalList.length;

  if (courseQ.isFetching && (!list || list.length === 0)) {
    return (
      <DecorBackground>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <View style={{
          paddingHorizontal: 20, 
          paddingTop: 8, 
          paddingBottom: 20,
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
        }}>
          <View>
            <AppHeader title="Courses" onRefresh={onRefresh} edgeOffset={20} />
          </View>
          <Text style={{
            color: 'rgba(255, 255, 255, 0.7)',
            fontSize: 14,
            fontWeight: '500',
            marginTop: 12,
          }}>
            Last updated {toRelativeTime(courseQ.lastUpdated as any)}
          </Text>
        </View>
        <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
          <Loader size={32} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={{
            marginTop: 20, 
            textAlign: 'center', 
            color: '#FFFFFF',
            fontSize: 16,
            fontWeight: '600',
            letterSpacing: -0.2,
          }}>
            Loading courses...
          </Text>
        </View>
      </DecorBackground>
    );
  }

  if (!list || list.length === 0) {
    return (
      <DecorBackground>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <View style={{
          paddingHorizontal: 20, 
          paddingTop: 8, 
          paddingBottom: 20,
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
        }}>
          <View>
            <AppHeader title="Courses" onRefresh={onRefresh} edgeOffset={20} />
          </View>
          <Text style={{
            color: 'rgba(255, 255, 255, 0.7)',
            fontSize: 14,
            fontWeight: '500',
            marginTop: 12,
          }}>
            Last updated {toRelativeTime(courseQ.lastUpdated as any)}
          </Text>
        </View>
        <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
          <View style={{
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            borderRadius: 20,
            padding: 20,
            marginBottom: 24,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.15)',
          }}>
            <BookOpen size={48} color="#FFFFFF" />
          </View>
          <Text style={{
            textAlign: 'center', 
            marginBottom: 12,
            color: '#FFFFFF',
            fontSize: 24,
            fontWeight: '700',
            letterSpacing: -0.3,
          }}>
            No Courses Found
          </Text>
          <Text style={{
            textAlign: 'center', 
            color: 'rgba(255, 255, 255, 0.7)', 
            lineHeight: 22,
            fontSize: 16,
            fontWeight: '500',
            letterSpacing: -0.1,
            paddingHorizontal: 40,
          }}>
            Your course information will appear here once available.
            Pull down to refresh.
          </Text>
        </View>
      </DecorBackground>
    );
  }

  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Apple-Style Header Section */}
      <View style={{
        paddingHorizontal: 20, 
        paddingTop: 8, 
        paddingBottom: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
      }}>
        <AppHeader title="Courses" onRefresh={onRefresh} edgeOffset={20} />
        <Text style={{
          color: 'rgba(255, 255, 255, 0.7)',
          fontSize: 14,
          fontWeight: '500',
          marginTop: 12,
        }}>
          Last updated {toRelativeTime(courseQ.lastUpdated as any)}
        </Text>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={courseQ.isFetching} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >

        {/* Apple-Style Hero Section */}
        <Animated.View
          entering={FadeInUp.delay(100)}
          style={{
            marginHorizontal: 20,
            marginBottom: 36,
            backgroundColor: 'rgba(28, 28, 30, 0.8)',
            borderRadius: 28,
            padding: 24,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.12)',
            shadowColor: '#000',
            shadowOpacity: 0.18,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 8 },
            elevation: 8,
          }}
        >
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 20,
          }}>
            <View style={{flex: 1}}>
              <Text style={{
                fontSize: 42,
                fontWeight: '700',
                color: '#FFFFFF',
                marginBottom: 6,
                letterSpacing: -0.6,
              }}>
                {totalCourses}
              </Text>
              <Text style={{
                fontSize: 18,
                color: 'rgba(255, 255, 255, 0.7)',
                fontWeight: '600',
                letterSpacing: -0.2,
              }}>
                Course{totalCourses !== 1 ? 's' : ''} Enrolled
              </Text>
            </View>
            
            <View style={{
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              borderRadius: 20,
              padding: 16,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.15)',
            }}>
              <GraduationCap size={32} color="#FFFFFF" />
            </View>
          </View>

          {/* Apple-Style Course Type Cards */}
          <View style={{
            flexDirection: 'row',
            gap: 16,
          }}>
            <View style={{
              flex: 1,
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              borderRadius: 20,
              padding: 20,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.15)',
            }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}>
                <View style={{
                  backgroundColor: 'rgba(96, 165, 250, 0.2)',
                  borderRadius: 12,
                  padding: 8,
                  borderWidth: 1,
                  borderColor: 'rgba(96, 165, 250, 0.3)',
                }}>
                  <BookOpen size={20} color="#60A5FA" />
                </View>
                <Text style={{
                  fontSize: 28,
                  fontWeight: '700',
                  color: '#FFFFFF',
                  letterSpacing: -0.5,
                }}>
                  {theoryCourses}
                </Text>
              </View>
              <Text style={{
                color: 'rgba(255, 255, 255, 0.7)',
                fontWeight: '600',
                fontSize: 14,
                letterSpacing: -0.2,
              }}>
                Theory Courses
              </Text>
            </View>

            <View style={{
              flex: 1,
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              borderRadius: 20,
              padding: 20,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.15)',
            }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}>
                <View style={{
                  backgroundColor: 'rgba(52, 211, 153, 0.2)',
                  borderRadius: 12,
                  padding: 8,
                  borderWidth: 1,
                  borderColor: 'rgba(52, 211, 153, 0.3)',
                }}>
                  <Target size={20} color="#34D399" />
                </View>
                <Text style={{
                  fontSize: 28,
                  fontWeight: '700',
                  color: '#FFFFFF',
                  letterSpacing: -0.5,
                }}>
                  {practicalCourses}
                </Text>
              </View>
              <Text style={{
                color: 'rgba(255, 255, 255, 0.7)',
                fontWeight: '600',
                fontSize: 14,
                letterSpacing: -0.2,
              }}>
                Practical Courses
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Theory Section */}
        {theoryList.length > 0 && (
          <Animated.View
            entering={FadeInUp.delay(150)}
            style={{ marginBottom: 20 }}
          >
            <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{
                    backgroundColor: 'rgba(96, 165, 250, 0.18)',
                    borderRadius: 12,
                    padding: 8,
                    borderWidth: 1,
                    borderColor: 'rgba(96, 165, 250, 0.28)'
                  }}>
                    <BookOpen size={18} color="#60A5FA" />
                  </View>
                  <View>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.6)',
                      fontSize: 10,
                      fontWeight: '700',
                      letterSpacing: 0.6,
                    }}>
                      CATEGORY
                    </Text>
                    <Text style={{
                      color: '#FFFFFF',
                      fontSize: 20,
                      fontWeight: '700',
                      letterSpacing: -0.2,
                      marginTop: 2,
                    }}>Theory</Text>
                  </View>
                </View>
                <View style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  borderRadius: 14,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.14)'
                }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>{theoryList.length}</Text>
                </View>
              </View>
              <View style={{
                marginTop: 12,
                height: 0.5,
                backgroundColor: 'rgba(255, 255, 255, 0.08)'
              }} />
            </View>
            <FlatList
              data={theoryList}
              key={`theory-grid-${numColumns}`}
              keyExtractor={(it, idx) => `${getField(it, ['courseCode', 'code'], 'T')}-${idx}`}
              renderItem={({item, index}) => (
                <CourseCard course={item} index={index} />
              )}
              numColumns={numColumns}
              columnWrapperStyle={numColumns > 1 ? {gap: 12, justifyContent: 'flex-start'} : undefined}
              contentContainerStyle={{
                gap: 12,
                paddingHorizontal: 20,
                paddingBottom: 12,
                paddingTop: 8
              }}
              scrollEnabled={false}
              removeClippedSubviews={true}
              maxToRenderPerBatch={12}
              updateCellsBatchingPeriod={50}
              initialNumToRender={12}
              windowSize={12}
            />
          </Animated.View>
        )}

        {/* Practical Section */}
        {practicalList.length > 0 && (
          <Animated.View
            entering={FadeInUp.delay(200)}
            style={{ marginBottom: 32 }}
          >
            <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{
                    backgroundColor: 'rgba(52, 211, 153, 0.18)',
                    borderRadius: 12,
                    padding: 8,
                    borderWidth: 1,
                    borderColor: 'rgba(52, 211, 153, 0.28)'
                  }}>
                    <Target size={18} color="#34D399" />
                  </View>
                  <View>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.6)',
                      fontSize: 10,
                      fontWeight: '700',
                      letterSpacing: 0.6,
                    }}>
                      CATEGORY
                    </Text>
                    <Text style={{
                      color: '#FFFFFF',
                      fontSize: 20,
                      fontWeight: '700',
                      letterSpacing: -0.2,
                      marginTop: 2,
                    }}>Practical</Text>
                  </View>
                </View>
                <View style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  borderRadius: 14,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.14)'
                }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>{practicalList.length}</Text>
                </View>
              </View>
              <View style={{
                marginTop: 12,
                height: 0.5,
                backgroundColor: 'rgba(255, 255, 255, 0.08)'
              }} />
            </View>
            <FlatList
              data={practicalList}
              key={`practical-grid-${numColumns}`}
              keyExtractor={(it, idx) => `${getField(it, ['courseCode', 'code'], 'P')}-${idx}`}
              renderItem={({item, index}) => (
                <CourseCard course={item} index={index} />
              )}
              numColumns={numColumns}
              columnWrapperStyle={numColumns > 1 ? {gap: 12, justifyContent: 'flex-start'} : undefined}
              contentContainerStyle={{
                gap: 12,
                paddingHorizontal: 20,
                paddingBottom: 32,
                paddingTop: 8
              }}
              scrollEnabled={false}
              removeClippedSubviews={true}
              maxToRenderPerBatch={12}
              updateCellsBatchingPeriod={50}
              initialNumToRender={12}
              windowSize={12}
            />
          </Animated.View>
        )}
      </ScrollView>

      {/* Apple-Style Snackbar */}
      <Snackbar
        visible={snackVisible}
        onDismiss={() => setSnackVisible(false)}
        duration={4000}
        style={{
          backgroundColor: 'rgba(28, 28, 30, 0.95)',
          borderRadius: 20,
          marginHorizontal: 20,
          marginBottom: 40,
          borderWidth: 1,
          borderColor: 'rgba(255, 59, 48, 0.4)',
        }}
        action={{
          label: 'Dismiss',
          onPress: () => setSnackVisible(false),
          labelStyle: {
            color: '#FFFFFF',
            fontWeight: '600',
            fontSize: 15,
          },
        }}
        theme={{
          colors: {
            onSurface: '#FFFFFF',
          },
        }}
      >
        <Text style={{
          color: '#FFFFFF',
          fontWeight: '600',
          fontSize: 15,
          lineHeight: 20,
        }}>
          {snackMsg}
        </Text>
      </Snackbar>
    </DecorBackground>
  );
}