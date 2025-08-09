import React from 'react';
import {ScrollView} from 'react-native';
import {Button, Card, List, Text} from 'react-native-paper';
import {useAuth} from '@state/auth/AuthContext';

export default function ProfileScreen(): React.JSX.Element {
  const {logout} = useAuth();
  return (
    <ScrollView contentContainerStyle={{padding: 16, gap: 16}}>
      <Card style={{borderRadius: 16}}>
        <Card.Title title="Account" subtitle="Settings" />
        <List.Section>
          <List.Item title="Appearance" left={p => <List.Icon {...p} icon="theme-light-dark" />} />
          <List.Item title="Notifications" left={p => <List.Icon {...p} icon="bell-outline" />} />
        </List.Section>
        <Card.Actions>
          <Button mode="contained-tonal" onPress={logout} icon="logout">Sign out</Button>
        </Card.Actions>
      </Card>
      <Text style={{opacity: 0.6, textAlign: 'center'}}>Built with React Native and Paper</Text>
    </ScrollView>
  );
}


