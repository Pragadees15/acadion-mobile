import React, {useState} from 'react';
import {KeyboardAvoidingView, Platform, View, Image} from 'react-native';
import {Button, HelperText, Text, TextInput, useTheme} from 'react-native-paper';
import {LogIn} from 'lucide-react-native';
import Animated, {FadeInDown, ReduceMotion} from 'react-native-reanimated';
import {useAuth} from '@state/auth/AuthContext';
import {DecorBackground, GlassCard} from '@components';

export default function LoginScreen(): React.JSX.Element {
  const {login, isLoading} = useAuth();
  const theme = useTheme();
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
    <DecorBackground>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{flex: 1, padding: 20, justifyContent: 'center'}}>
        <Animated.View entering={FadeInDown.springify().reduceMotion(ReduceMotion.System)}>
          <View style={{alignItems: 'center', marginBottom: 16}}>
            <Image
              source={require('../../../icon-square.png')}
              style={{width: 96, height: 96, marginBottom: 8}}
              resizeMode="contain"
              accessibilityLabel="SRM Academia logo"
            />
            <Text variant="headlineMedium" style={{fontWeight: '800', color: theme.colors.primary}}>SRM Academia</Text>
            <Text style={{opacity: 0.8, marginTop: 4}}>Sign in to continue</Text>
          </View>
          <GlassCard>
            <View style={{gap: 16}}>
              <TextInput
                mode="outlined"
                label="SRM Email ID"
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
              <Button mode="contained" onPress={onSubmit} loading={isLoading} disabled={disabled} icon={() => <LogIn size={18} color="#fff" />}>Sign In</Button>
              <Text variant="bodySmall" style={{opacity: 0.7, textAlign: 'center'}}>
                Your credentials are used only to authenticate with Academia.
              </Text>
            </View>
          </GlassCard>
        </Animated.View>
      </KeyboardAvoidingView>
    </DecorBackground>
  );
}


