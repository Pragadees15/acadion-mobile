import React, {useEffect, useState} from 'react';
import {FlatList} from 'react-native';
import {Card, List, Text} from 'react-native-paper';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';

type MarkItem = {
  course: string;
  category: string;
  marks: {exam: string; obtained: number; maxMark: number}[];
  total: {obtained: number; maxMark: number};
};

export default function MarksScreen(): React.JSX.Element {
  const {cookies} = useAuth();
  const [items, setItems] = useState<MarkItem[]>([]);

  useEffect(() => {
    (async () => {
      if (!cookies) return;
      const res = await AcademiaApi.getMarks(cookies);
      if (!res.error && res.markList) setItems(res.markList as MarkItem[]);
    })();
  }, [cookies]);

  return (
    <FlatList
      contentContainerStyle={{padding: 16, gap: 12}}
      data={items}
      keyExtractor={(it, idx) => `${it.course}-${idx}`}
      renderItem={({item}) => (
        <Card style={{borderRadius: 16}}>
          <Card.Title title={item.course} subtitle={item.category} />
          <Card.Content>
            {item.marks.map((m, i) => (
              <List.Item
                key={`${m.exam}-${i}`}
                title={`${m.exam}: ${m.obtained}/${m.maxMark}`}
                left={p => <List.Icon {...p} icon="check-circle-outline" />}
              />
            ))}
            <Text variant="titleMedium">Total: {item.total.obtained}/{item.total.maxMark}</Text>
          </Card.Content>
        </Card>
      )}
    />
  );
}


