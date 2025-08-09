import React, {useEffect, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {ActivityIndicator, Card, List, Text, Button} from 'react-native-paper';
import {useNavigation} from '@react-navigation/native';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';

export default function DashboardScreen(): React.JSX.Element {
  const navigation = useNavigation<any>();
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
      <Card mode="elevated" style={{borderRadius: 16}}>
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

      <Card mode="elevated" style={{borderRadius: 16}}>
        <Card.Title title="Quick Links" />
        <List.Section>
          <List.Item
            title="Attendance"
            left={p => <List.Icon {...p} icon="account-check-outline" />}
            right={p => (
              <Button compact mode="text" onPress={() => navigation.navigate('Attendance')}>
                Open
              </Button>
            )}
            onPress={() => navigation.navigate('Attendance')}
          />
          <List.Item
            title="Timetable"
            left={p => <List.Icon {...p} icon="calendar-month-outline" />}
            right={p => (
              <Button compact mode="text" onPress={() => navigation.navigate('Timetable')}>
                Open
              </Button>
            )}
            onPress={() => navigation.navigate('Timetable')}
          />
          <List.Item
            title="Marks"
            left={p => <List.Icon {...p} icon="chart-bar" />}
            right={p => (
              <Button compact mode="text" onPress={() => navigation.navigate('Marks')}>
                Open
              </Button>
            )}
            onPress={() => navigation.navigate('Marks')}
          />
        </List.Section>
      </Card>
    </ScrollView>
  );
}


