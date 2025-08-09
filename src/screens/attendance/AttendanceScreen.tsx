import React, {useEffect, useState} from 'react';
import {FlatList, View} from 'react-native';
import {Card, List, ProgressBar, Text, useTheme} from 'react-native-paper';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';

type AttendanceItem = {
  courseCode: string;
  courseTitle: string;
  courseCategory: string;
  courseFaculty: string;
  courseSlot: string;
  courseConducted: number;
  courseAbsent: number;
  courseAttendance: string; // e.g. "92%"
};

export default function AttendanceScreen(): React.JSX.Element {
  const theme = useTheme();
  const {cookies} = useAuth();
  const [items, setItems] = useState<AttendanceItem[]>([]);

  useEffect(() => {
    (async () => {
      if (!cookies) return;
      const res = await AcademiaApi.getAttendance(cookies);
      if (!res.error && res.attendance) {
        setItems(res.attendance as AttendanceItem[]);
      }
    })();
  }, [cookies]);

  return (
    <FlatList
      contentContainerStyle={{padding: 16, gap: 12}}
      data={items}
      keyExtractor={(it, idx) => `${it.courseCode}-${idx}`}
      renderItem={({item}) => {
        const pct = Number(String(item.courseAttendance).replace('%', '')) / 100;
        return (
          <Card style={{borderRadius: 16}}>
            <Card.Title title={`${item.courseCode} • ${item.courseTitle}`} subtitle={`${item.courseCategory} • ${item.courseSlot}`} />
            <Card.Content>
              <View style={{gap: 8}}>
                <Text>Faculty: {item.courseFaculty}</Text>
                <Text>
                  Conducted: {item.courseConducted} • Absent: {item.courseAbsent}
                </Text>
                <ProgressBar
                  progress={Number.isFinite(pct) ? pct : 0}
                  color={pct >= 0.85 ? theme.colors.primary : pct >= 0.75 ? theme.colors.secondary : theme.colors.error}
                />
                <Text variant="labelLarge">{item.courseAttendance}</Text>
              </View>
            </Card.Content>
          </Card>
        );
      }}
    />
  );
}


