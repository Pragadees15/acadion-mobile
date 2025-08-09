import React, {useEffect, useState} from 'react';
import {FlatList, View} from 'react-native';
import {Card, Divider, List, Text} from 'react-native-paper';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';

type DaySchedule = {
  dayOrder: string;
  class: {
    slot: string;
    isClass: boolean;
    courseTitle?: string;
    courseCode?: string;
    courseType?: string;
    courseCategory?: string;
    courseRoomNo?: string;
    time: string;
  }[];
};

export default function TimetableScreen(): React.JSX.Element {
  const {cookies} = useAuth();
  const [days, setDays] = useState<DaySchedule[]>([]);

  useEffect(() => {
    (async () => {
      if (!cookies) return;
      const res = await AcademiaApi.getTimetable(cookies);
      if (!res.error && res.timetable) setDays(res.timetable as DaySchedule[]);
    })();
  }, [cookies]);

  return (
    <FlatList
      contentContainerStyle={{padding: 16, gap: 12}}
      data={days}
      keyExtractor={(it, idx) => `${it.dayOrder}-${idx}`}
      renderItem={({item}) => (
        <Card style={{borderRadius: 16}}>
          <Card.Title title={`Day Order ${item.dayOrder}`} />
          <Card.Content>
            {item.class.map((cls, i) => (
              <View key={`${cls.slot}-${i}`} style={{paddingVertical: 6}}>
                <List.Item
                  title={cls.courseTitle || 'Free'}
                  description={`${cls.time} • ${cls.courseCode ?? cls.slot} ${cls.courseRoomNo ? '• ' + cls.courseRoomNo : ''}`}
                  left={p => <List.Icon {...p} icon={cls.isClass ? 'book-outline' : 'coffee'} />}
                />
                {i < item.class.length - 1 ? <Divider /> : null}
              </View>
            ))}
          </Card.Content>
        </Card>
      )}
    />
  );
}


