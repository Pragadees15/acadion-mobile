import React, {useEffect, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {ActivityIndicator, Card, List, Text} from 'react-native-paper';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';

export default function DashboardScreen(): React.JSX.Element {
  const {cookies} = useAuth();
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState<string>('');
  const [section, setSection] = useState<string>('');
  const [semester, setSemester] = useState<string>('');

  useEffect(() => {
    (async () => {
      if (!cookies) return;
      setLoading(true);
      const res = await AcademiaApi.getUserInfo(cookies);
      if (!res.error && res.userInfo) {
        setName(res.userInfo.name);
        setSection(res.userInfo.section);
        setSemester(res.userInfo.semester);
      }
      setLoading(false);
    })();
  }, [cookies]);

  return (
    <ScrollView contentContainerStyle={{padding: 16, gap: 16}}>
      <Card>
        <Card.Title title="Welcome" subtitle={name || 'Student'} />
        <Card.Content>
          {loading ? (
            <ActivityIndicator />
          ) : (
            <View style={{gap: 8}}>
              <Text variant="titleMedium">Section: {section || '-'}</Text>
              <Text variant="titleMedium">Semester: {semester || '-'}</Text>
            </View>
          )}
        </Card.Content>
      </Card>

      <Card>
        <Card.Title title="Quick Links" />
        <List.Section>
          <List.Item title="Attendance" left={p => <List.Icon {...p} icon="account-check-outline" />} />
          <List.Item title="Timetable" left={p => <List.Icon {...p} icon="calendar-month-outline" />} />
          <List.Item title="Marks" left={p => <List.Icon {...p} icon="chart-bar" />} />
        </List.Section>
      </Card>
    </ScrollView>
  );
}


