import React, {useEffect, useState} from 'react';
import {View, Text, Button, StyleSheet, Alert} from 'react-native';
import {useUnifiedAttendance} from '../hooks/useUnifiedAttendance';

/**
 * Example component showing how to use the new attendance notification system
 * 
 * This component demonstrates:
 * - Initializing the notification service
 * - Checking for attendance changes
 * - Displaying recent changes
 * - Manual checking (pull-to-refresh)
 * - Service status and debugging
 */

export function AttendanceNotificationExample() {
  const {
    isServiceReady,
    recentChanges,
    status,
    isChecking,
    checkForChanges,
    getStatus,
    clearData,
    getChangesForCourse,
    getCourseTrend,
  } = useUnifiedAttendance();

  // Create manual check functionality
  const [isManualChecking, setIsManualChecking] = useState(false);
  const [lastCheckTime, setLastCheckTime] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  
  const manualCheck = async (forceCheck: boolean = true) => {
    setIsManualChecking(true);
    setLastError(null);
    try {
      const changes = await checkForChanges(forceCheck);
      setLastCheckTime(Date.now());
      return changes;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setLastError(errorMessage);
      throw error;
    } finally {
      setIsManualChecking(false);
    }
  };

  const [selectedCourse, setSelectedCourse] = useState<string>('');

  // Auto-check for changes when component mounts
  useEffect(() => {
    if (isServiceReady) {
      checkForChanges(false);
    }
  }, [isServiceReady, checkForChanges]);

  const handleManualCheck = async () => {
    try {
      const changes = await manualCheck(true);
      if (changes.length > 0) {
        Alert.alert('Changes Found', `Found ${changes.length} attendance changes`);
      } else {
        Alert.alert('No Changes', 'No new attendance changes found');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to check for changes');
    }
  };

  const handleClearData = async () => {
    Alert.alert(
      'Clear Data',
      'This will clear all attendance notification data. Continue?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearData();
            Alert.alert('Success', 'Data cleared successfully');
          },
        },
      ]
    );
  };

  const handleGetStatus = async () => {
    const serviceStatus = await getStatus();
    if (serviceStatus) {
      Alert.alert(
        'Service Status',
        `Initialized: ${serviceStatus.isInitialized}\n` +
        `Notifications Enabled: ${serviceStatus.settings.enabled}\n` +
        `Attendance Enabled: ${serviceStatus.settings.attendanceEnabled}\n` +
        `Per Course: ${serviceStatus.settings.perCourse}\n` +
        `Check Interval: ${serviceStatus.settings.checkInterval} minutes\n` +
        `Has Snapshot: ${serviceStatus.hasSnapshot}`
      );
    }
  };

  const getUniqueCourses = () => {
    const courses = new Set<string>();
    recentChanges.forEach(change => {
      courses.add(`${change.courseCode} (${change.courseSlot})`);
    });
    return Array.from(courses);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Attendance Notifications</Text>
      
      <View style={styles.statusContainer}>
        <Text style={styles.statusText}>
          Status: {isServiceReady ? '✅ Initialized' : '❌ Not Initialized'}
        </Text>
        <Text style={styles.statusText}>
          Checking: {isChecking || isManualChecking ? '⏳ Yes' : '✅ No'}
        </Text>
        {lastCheckTime && (
          <Text style={styles.statusText}>
            Last Check: {new Date(lastCheckTime).toLocaleString()}
          </Text>
        )}
        {lastError && (
          <Text style={styles.errorText}>Error: {lastError}</Text>
        )}
      </View>

      <View style={styles.buttonContainer}>
        <Button
          title="Manual Check"
          onPress={handleManualCheck}
          disabled={isChecking || isManualChecking}
        />
        <Button
          title="Get Status"
          onPress={handleGetStatus}
        />
        <Button
          title="Clear Data"
          onPress={handleClearData}
          color="red"
        />
      </View>

      <View style={styles.changesContainer}>
        <Text style={styles.sectionTitle}>
          Recent Changes ({recentChanges.length})
        </Text>
        
        {recentChanges.length === 0 ? (
          <Text style={styles.noChangesText}>No recent changes</Text>
        ) : (
          recentChanges.slice(-5).map((change, index) => (
            <View key={index} style={styles.changeItem}>
              <Text style={styles.courseText}>
                {change.courseCode} ({change.courseSlot})
              </Text>
              <Text style={styles.changeText}>
                {change.changeType === 'increased' ? '📈' : 
                 change.changeType === 'decreased' ? '📉' : '➡️'} 
                {change.previousState.percent.toFixed(1)}% → {change.newState.percent.toFixed(1)}%
              </Text>
              <Text style={styles.timeText}>
                {new Date(change.timestamp).toLocaleString()}
              </Text>
            </View>
          ))
        )}
      </View>

      {getUniqueCourses().length > 0 && (
        <View style={styles.coursesContainer}>
          <Text style={styles.sectionTitle}>Courses with Changes</Text>
          {getUniqueCourses().map((course, index) => (
            <View key={index} style={styles.courseItem}>
              <Text style={styles.courseText}>{course}</Text>
              <Text style={styles.trendText}>
                Trend: {getCourseTrend(course.split(' ')[0])}
              </Text>
            </View>
          ))}
        </View>
      )}

      {status && (
        <View style={styles.settingsContainer}>
          <Text style={styles.sectionTitle}>Settings</Text>
          <Text style={styles.settingText}>
            Notifications: {status.settings.enabled ? '✅' : '❌'}
          </Text>
          <Text style={styles.settingText}>
            Attendance: {status.settings.attendanceEnabled ? '✅' : '❌'}
          </Text>
          <Text style={styles.settingText}>
            Per Course: {status.settings.perCourse ? '✅' : '❌'}
          </Text>
          <Text style={styles.settingText}>
            Interval: {status.settings.checkInterval} minutes
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  statusContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  statusText: {
    fontSize: 14,
    marginBottom: 4,
  },
  errorText: {
    fontSize: 14,
    color: 'red',
    marginBottom: 4,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  changesContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  noChangesText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  changeItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 8,
  },
  courseText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  changeText: {
    fontSize: 14,
    color: '#333',
  },
  timeText: {
    fontSize: 12,
    color: '#666',
  },
  coursesContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  courseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  trendText: {
    fontSize: 12,
    color: '#666',
  },
  settingsContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
  },
  settingText: {
    fontSize: 14,
    marginBottom: 4,
  },
});
