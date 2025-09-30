import React, {useState, useRef} from 'react';
import {KeyboardAvoidingView, Platform, View, Image, Keyboard, Pressable, useWindowDimensions, StyleSheet} from 'react-native';
import {Button, HelperText, Text, TextInput, useTheme, Surface} from 'react-native-paper';
import {
  LogIn, 
  WifiOff, 
  AlertTriangle, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Sparkles,
  Shield,
} from 'lucide-react-native';
import Animated, {
  FadeInDown, 
  FadeInUp, 
  FadeOutDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import {useAuth} from '@state/auth/AuthContext';
import {DecorBackground, GlassCard, ConnectionStatus} from '@components';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
  useFormValidation,
  CommonSchemas,
  useLoadingState,
  LoadingType,
} from '../../utils';
import {colors, spacing, borderRadius, typography} from '../../theme/designSystem';

// Apple Design System Constants
const getAppleColors = (isDark: boolean = true) => ({
  // System colors - Apple's official color palette
  systemBlue: '#007AFF',
  systemGreen: '#34C759',
  systemIndigo: '#5856D6',
  systemOrange: '#FF9500',
  systemPink: '#FF2D92',
  systemPurple: '#AF52DE',
  systemRed: '#FF3B30',
  systemTeal: '#5AC8FA',
  systemYellow: '#FFCC00',
  
  // Gray scale - Apple's precise gray system
  systemGray: isDark ? '#8E8E93' : '#8E8E93',
  systemGray2: isDark ? '#636366' : '#AEAEB2',
  systemGray3: isDark ? '#48484A' : '#C7C7CC',
  systemGray4: isDark ? '#3A3A3C' : '#D1D1D6',
  systemGray5: isDark ? '#2C2C2E' : '#E5E5EA',
  systemGray6: isDark ? '#1C1C1E' : '#F2F2F7',
  
  // Background colors - Apple's layered background system
  systemBackground: isDark ? '#000000' : '#FFFFFF',
  systemBackgroundSecondary: isDark ? '#1C1C1E' : '#F2F2F7',
  systemBackgroundTertiary: isDark ? '#2C2C2E' : '#FFFFFF',
  systemBackgroundElevated: isDark ? '#1C1C1E' : '#FFFFFF',
  systemBackgroundElevatedSecondary: isDark ? '#2C2C2E' : '#F2F2F7',
  
  // Label colors - Apple's text hierarchy
  label: isDark ? '#FFFFFF' : '#000000',
  labelSecondary: isDark ? '#EBEBF5' : '#3C3C43',
  labelTertiary: isDark ? '#EBEBF599' : '#3C3C4399',
  labelQuaternary: isDark ? '#EBEBF566' : '#3C3C4366',
  
  // Separator and fill colors
  separator: isDark ? '#38383A' : '#3C3C434A',
  separatorOpaque: isDark ? '#38383A' : '#C6C6C8',
  fill: isDark ? '#78788033' : '#78788033',
  fillSecondary: isDark ? '#78788028' : '#78788028',
  fillTertiary: isDark ? '#7878801F' : '#7878801F',
  fillQuaternary: isDark ? '#78788014' : '#78788014',
  
  // Card and surface colors
  cardBackground: isDark ? '#1C1C1E' : '#FFFFFF',
  cardBackgroundSecondary: isDark ? '#2C2C2E' : '#F8F9FA',
  cardBorder: isDark ? '#38383A' : '#E5E5EA',
  
  // Status colors with proper contrast
  success: isDark ? '#30D158' : '#34C759',
  warning: isDark ? '#FF9F0A' : '#FF9500',
  error: isDark ? '#FF453A' : '#FF3B30',
  info: isDark ? '#64D2FF' : '#007AFF',
});

// Apple's precise spacing system
const APPLE_SPACING = {
  xs: 4,    // 4pt - minimal spacing
  sm: 8,    // 8pt - small spacing
  md: 12,   // 12pt - medium spacing
  lg: 16,   // 16pt - large spacing
  xl: 20,   // 20pt - extra large spacing
  xxl: 24,  // 24pt - section spacing
  xxxl: 32, // 32pt - major section spacing
  huge: 40, // 40pt - page-level spacing
};

// Apple's border radius system
const APPLE_RADIUS = {
  xs: 4,    // 4pt - small elements
  sm: 8,    // 8pt - buttons, small cards
  md: 12,   // 12pt - medium cards
  lg: 16,   // 16pt - large cards
  xl: 20,   // 20pt - extra large cards
  xxl: 24,  // 24pt - modal cards
  full: 9999, // Fully rounded
};

// Apple's typography scale with proper TypeScript types
const APPLE_TYPOGRAPHY = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, lineHeight: 41 },
  title1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
  title2: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  title3: { fontSize: 20, fontWeight: '600' as const, lineHeight: 25 },
  headline: { fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 17, fontWeight: '400' as const, lineHeight: 22 },
  callout: { fontSize: 16, fontWeight: '400' as const, lineHeight: 21 },
  subhead: { fontSize: 15, fontWeight: '400' as const, lineHeight: 20 },
  footnote: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  caption1: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  caption2: { fontSize: 11, fontWeight: '400' as const, lineHeight: 13 },
};

export default function LoginScreen(): React.JSX.Element {
  const {login, isLoading} = useAuth();
  const theme = useTheme();
  const networkState = useNetworkState();
  const {width: screenWidth, height: screenHeight} = useWindowDimensions();
  
  // Apple design system
  const appleColors = getAppleColors();
  const styles = createStyles(appleColors);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const passwordRef = useRef<any>(null);
  
  // Form validation
  const {
    formState,
    setFieldValue,
    setFieldTouched,
    validateForm,
    isFormValid,
    hasErrors,
  } = useFormValidation(
    { username: '', password: '' },
    CommonSchemas.login
  );
  
  // Loading state
  const {
    isLoading: isSubmitting,
    startLoading,
    stopLoading,
  } = useLoadingState();
  
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onSubmit = async () => {
    const validation = validateForm();
    if (!validation.isValid) {
      return;
    }

    const formValues = validation.formData;

    // Check network connectivity
    if (networkState.isOffline) {
      // Handle offline error appropriately
      return;
    }

    Keyboard.dismiss();
    setSubmitError(null);

    startLoading({ type: LoadingType.SUBMIT, message: 'Signing in...' });
    
    try {
      const res = await login(formValues.username.trim(), formValues.password);
      if (!res.ok) {
        const appError = categorizeError(new Error(res.message ?? 'Login failed'), 'LoginScreen.onSubmit');
        logError(appError);
        setSubmitError(res.message ?? 'Login failed');
        return;
      }
    } catch (err) {
      const appError = categorizeError(err, 'LoginScreen.onSubmit');
      const userMessage = getErrorMessage(appError);
      logError(appError);
      setSubmitError(userMessage);
    } finally {
      stopLoading();
    }
  };

  const getErrorIcon = (errorMessage: string) => {
    const iconColor = theme.colors.error;
    
    if (errorMessage.includes('network') || errorMessage.includes('connection') || errorMessage.includes('internet')) {
      return <WifiOff size={16} color={iconColor} />;
    }
    if (errorMessage.includes('credentials') || errorMessage.includes('password') || errorMessage.includes('username')) {
      return <LogIn size={16} color={iconColor} />;
    }
    return <AlertTriangle size={16} color={iconColor} />;
  };

  const disabled = !isFormValid || isLoading || isSubmitting || networkState.isOffline;
  const displayError = submitError || (hasErrors ? 'Please fix the form errors above.' : null);

  // Responsive design
  const isSmallScreen = screenHeight < 700;
  const isTablet = screenWidth > 600;
  const maxContentWidth = isTablet ? 480 : screenWidth - 32;

  // Button animation
  const buttonScale = useSharedValue(1);
  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{scale: buttonScale.value}],
  }));

  const handleButtonPress = () => {
    if (disabled) return;
    buttonScale.value = withSpring(0.95, {damping: 15}, () => {
      buttonScale.value = withSpring(1, {damping: 15});
    });
    onSubmit();
  };

  return (
    <DecorBackground>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{flex: 1}}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        
        <View style={{
          flex: 1,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xl,
          paddingBottom: spacing.lg,
          justifyContent: 'center',
          alignItems: 'center',
        }}>

          {/* Connection Status */}
          <ConnectionStatus
            isOnline={!networkState.isOffline}
            onRetry={() => {/* Network will auto-recover */}}
            style={{
              position: 'absolute', 
              top: spacing.xl, 
              left: spacing.lg, 
              right: spacing.lg, 
              zIndex: 1
            }}
          />

          {/* Apple-Style Header Section */}
          <Animated.View 
            entering={FadeInDown.delay(200)}
            style={styles.headerContainer}>
            
            {/* Logo */}
            <Animated.View entering={FadeInUp.delay(300)}>
              <View style={styles.logoContainer}>
                <View style={styles.logoBox}>
                  <Image
                    source={require('../../../icon-square.png')}
                    style={styles.logo}
                    resizeMode="contain"
                    accessibilityLabel="SRM Academia logo"
                  />
                </View>
              </View>
            </Animated.View>
            
            {/* Title */}
            <Animated.View entering={FadeInUp.delay(400)} style={styles.titleContainer}>
              <View style={styles.titleRow}>
                <Sparkles size={20} color={appleColors.label} />
                <Text style={styles.appTitle}>
                  Acadion
                </Text>
                <Sparkles size={20} color={appleColors.label} />
              </View>
              <Text style={styles.subtitle}>
                Welcome back to your academic journey
              </Text>
            </Animated.View>
          </Animated.View>

          {/* Apple-Style Login Form */}
          <View style={styles.formContainer}>
            <View style={styles.formContent}>
              
              {/* Username Input */}
              <Animated.View entering={FadeInUp.delay(500)}>
                <View style={styles.inputContainer}>
                  <View style={styles.inputLabelContainer}>
                    <Mail size={16} color={appleColors.labelSecondary} />
                    <Text style={styles.inputLabel}>Email Address</Text>
                  </View>
                  <TextInput
                    mode="outlined"
                    placeholder="Enter your SRM email ID"
                    value={formState.username?.value || ''}
                    onChangeText={(text) => setFieldValue('username', text)}
                    onBlur={() => setFieldTouched('username')}
                    autoCapitalize="none"
                    autoComplete="username"
                    keyboardType="email-address"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    error={formState.username?.touched && !formState.username?.isValid}
                    style={styles.textInput}
                    contentStyle={styles.textInputContent}
                    outlineStyle={[
                      styles.textInputOutline,
                      formState.username?.touched && !formState.username?.isValid && styles.textInputOutlineError
                    ]}
                    theme={{
                      colors: {
                        primary: appleColors.label,
                        outline: appleColors.separator,
                        onSurfaceVariant: appleColors.labelTertiary,
                      },
                    }}
                  />
                  {formState.username?.touched && formState.username?.error && (
                    <Text style={styles.errorText}>
                      {formState.username.error}
                    </Text>
                  )}
                </View>
              </Animated.View>

              {/* Password Input */}
              <Animated.View entering={FadeInUp.delay(600)}>
                <View style={styles.inputContainer}>
                  <View style={styles.inputLabelContainer}>
                    <Lock size={16} color={appleColors.labelSecondary} />
                    <Text style={styles.inputLabel}>Password</Text>
                  </View>
                  <TextInput
                    ref={passwordRef}
                    mode="outlined"
                    placeholder="Enter your password"
                    value={formState.password?.value || ''}
                    onChangeText={(text) => setFieldValue('password', text)}
                    onBlur={() => setFieldTouched('password')}
                    secureTextEntry={!showPassword}
                    autoComplete="password"
                    returnKeyType="done"
                    onSubmitEditing={onSubmit}
                    error={formState.password?.touched && !formState.password?.isValid}
                    style={styles.textInput}
                    contentStyle={styles.textInputContent}
                    outlineStyle={[
                      styles.textInputOutline,
                      formState.password?.touched && !formState.password?.isValid && styles.textInputOutlineError
                    ]}
                    theme={{
                      colors: {
                        primary: appleColors.label,
                        outline: appleColors.separator,
                        onSurfaceVariant: appleColors.labelTertiary,
                      },
                    }}
                    right={
                      <TextInput.Icon
                        icon={showPassword ? 'eye-off' : 'eye'}
                        onPress={() => setShowPassword(v => !v)}
                      />
                    }
                  />
                  {formState.password?.touched && formState.password?.error && (
                    <Text style={styles.errorText}>
                      {formState.password.error}
                    </Text>
                  )}
                </View>
              </Animated.View>

              {/* Apple-Style Error Display */}
              {displayError && (
                <Animated.View
                  entering={FadeInDown.duration(300)}
                  exiting={FadeOutDown.duration(200)}
                  style={styles.errorContainer}>
                  {getErrorIcon(displayError)}
                  <Text style={styles.errorText}>
                    {displayError}
                  </Text>
                </Animated.View>
              )}

              {/* Apple-Style Submit Button */}
              <Animated.View entering={FadeInUp.delay(700)}>
                <Animated.View style={buttonAnimatedStyle}>
                  <Pressable
                    onPress={handleButtonPress}
                    disabled={disabled}
                    style={({pressed}) => [
                      styles.submitButton,
                      disabled && styles.submitButtonDisabled,
                      pressed && styles.submitButtonPressed
                    ]}>
                  <View style={styles.submitButtonContent}>
                    {!(isLoading || isSubmitting) && (
                      <LogIn size={20} color={disabled ? appleColors.labelTertiary : appleColors.label} />
                    )}
                    <Text style={[
                      styles.submitButtonText,
                      disabled && styles.submitButtonTextDisabled
                    ]}>
                      {isLoading || isSubmitting ? 'Signing In...' : 'Sign In'}
                    </Text>
                  </View>
                </Pressable>
                </Animated.View>
              </Animated.View>

              {/* Apple-Style Network Status */}
              {networkState.isOffline && (
                <Animated.View entering={FadeInDown.delay(800)}>
                  <View style={styles.networkStatusContainer}>
                    <WifiOff size={16} color={appleColors.error} />
                    <Text style={styles.networkStatusText}>
                      Offline Mode - Check your connection
                    </Text>
                  </View>
                </Animated.View>
              )}

              {/* Apple-Style Security Notice */}
              <Animated.View entering={FadeInUp.delay(900)}>
                <View style={styles.securityNoticeContainer}>
                  <Shield size={16} color={appleColors.labelSecondary} />
                  <View style={styles.securityNoticeContent}>
                    <Text style={styles.securityNoticeText}>
                      Your credentials are used only to authenticate with Academia
                    </Text>
                    <Text style={styles.securityNoticeSubtext}>
                      Secure • Private • Encrypted
                    </Text>
                  </View>
                </View>
              </Animated.View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </DecorBackground>
  );
}

// Apple-style dynamic styles
const createStyles = (colors: any) => StyleSheet.create({
  // Header styles
  headerContainer: {
    width: '100%',
    alignItems: 'center',
    marginBottom: APPLE_SPACING.xxxl,
  },
  
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Square logo box with border and subtle shadow
  logoBox: {
    width: 88,
    height: 88,
    borderRadius: APPLE_RADIUS.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.separator,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 6,
  },

  logo: {
    width: 64,
    height: 64,
  },
  
  titleContainer: {
    marginTop: APPLE_SPACING.lg,
    alignItems: 'center',
    width: '100%',
  },
  
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.sm,
    marginBottom: APPLE_SPACING.xs,
    width: '100%',
  },
  
  appTitle: {
    ...APPLE_TYPOGRAPHY.largeTitle,
    color: colors.label,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  
  subtitle: {
    ...APPLE_TYPOGRAPHY.body,
    color: colors.labelSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: '90%',
  },
  
  // Form styles
  formContainer: {
    width: '100%',
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.xl,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
  },
  
  formContent: {
    padding: APPLE_SPACING.xl,
    gap: APPLE_SPACING.lg,
  },
  
  // Input styles
  inputContainer: {
    gap: APPLE_SPACING.sm,
  },
  
  inputLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.sm,
  },
  
  inputLabel: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelSecondary,
    fontWeight: '600',
  },
  
  textInput: {
    backgroundColor: colors.fillTertiary,
  },
  
  textInputContent: {
    paddingVertical: APPLE_SPACING.md,
    paddingHorizontal: APPLE_SPACING.lg,
  },
  
  textInputOutline: {
    borderRadius: APPLE_RADIUS.md,
    borderWidth: 0.5,
    borderColor: colors.separator,
  },
  
  textInputOutlineError: {
    borderColor: colors.error,
  },
  
  errorText: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.error,
    marginTop: APPLE_SPACING.xs,
  },
  
  // Error container
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.md,
    padding: APPLE_SPACING.md,
    borderRadius: APPLE_RADIUS.md,
    backgroundColor: colors.error + '10',
    borderWidth: 0.5,
    borderColor: colors.error + '20',
  },
  
  // Submit button styles
  submitButton: {
    backgroundColor: colors.label,
    borderRadius: APPLE_RADIUS.lg,
    paddingVertical: APPLE_SPACING.lg,
    paddingHorizontal: APPLE_SPACING.xl,
  },
  
  submitButtonDisabled: {
    backgroundColor: colors.fillSecondary,
  },
  
  submitButtonPressed: {
    transform: [{scale: 0.98}],
  },
  
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.sm,
  },
  
  submitButtonText: {
    ...APPLE_TYPOGRAPHY.headline,
    color: colors.systemBackground,
    fontWeight: '600',
  },
  
  submitButtonTextDisabled: {
    color: colors.labelTertiary,
  },
  
  // Network status styles
  networkStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.sm,
    padding: APPLE_SPACING.md,
    backgroundColor: colors.error + '10',
    borderRadius: APPLE_RADIUS.sm,
    borderWidth: 0.5,
    borderColor: colors.error + '20',
  },
  
  networkStatusText: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.error,
    fontWeight: '600',
    textAlign: 'center',
    flex: 1,
  },
  
  // Security notice styles
  securityNoticeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.md,
    padding: APPLE_SPACING.md,
    backgroundColor: colors.fillSecondary,
    borderRadius: APPLE_RADIUS.sm,
    borderWidth: 0.5,
    borderColor: colors.separator,
  },
  
  securityNoticeContent: {
    flex: 1,
    alignItems: 'center',
  },
  
  securityNoticeText: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  
  securityNoticeSubtext: {
    ...APPLE_TYPOGRAPHY.caption2,
    color: colors.labelTertiary,
    textAlign: 'center',
    marginTop: APPLE_SPACING.xs,
    lineHeight: 14,
  },
});

