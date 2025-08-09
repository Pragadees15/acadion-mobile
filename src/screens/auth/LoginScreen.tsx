import React, {useState} from 'react';
import {KeyboardAvoidingView, Platform, View} from 'react-native';
import {Button, Card, HelperText, Text, TextInput} from 'react-native-paper';
import {useAuth} from '@state/auth/AuthContext';

export default function LoginScreen(): React.JSX.Element {
  const {login, isLoading} = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);

  async function onSubmit() {
    setError(undefined);
    const res = await login(username, password);
    if (!res.ok) setError(res.message ?? 'Login failed');
  }

  const disabled = !username || !password || isLoading;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{flex: 1, padding: 16, justifyContent: 'center'}}>
      <Card mode="elevated" style={{borderRadius: 16}}>
        <Card.Title title="SRM Academia" subtitle="Sign in to continue" />
        <Card.Content>
          <View style={{gap: 16}}>
            <TextInput
              mode="outlined"
              label="Registration Number"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoComplete="username"
              keyboardType="default"
              left={<TextInput.Icon icon="account" />}
            />
            <TextInput
              mode="outlined"
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              left={<TextInput.Icon icon="lock" />}
            />
            {error ? <HelperText type="error">{error}</HelperText> : null}
            <Button mode="contained" onPress={onSubmit} loading={isLoading} disabled={disabled}>
              Sign In
            </Button>
            <Text variant="bodySmall" style={{opacity: 0.7, textAlign: 'center'}}>
              Your credentials are used only to authenticate with Academia.
            </Text>
          </View>
        </Card.Content>
      </Card>
    </KeyboardAvoidingView>
  );
}


