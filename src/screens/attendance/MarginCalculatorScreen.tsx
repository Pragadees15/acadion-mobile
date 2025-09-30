import React, {useMemo, useState} from 'react';
import {KeyboardAvoidingView, Platform, ScrollView, View, Pressable, Dimensions, StatusBar} from 'react-native';
import {Text, TextInput, useTheme} from 'react-native-paper';
import Animated, {FadeInDown, FadeInUp, FadeIn} from 'react-native-reanimated';
import {AppHeader, DecorBackground} from '@components';
import {
  Calculator,
  Target,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Calendar,
  CheckCircle,
  RotateCcw,
} from 'lucide-react-native';

const {width} = Dimensions.get('window');

function parseNumber(input: string): number {
  const cleaned = input.replace(/[^0-9.]/g, '');
  const asNum = Number(cleaned);
  return Number.isFinite(asNum) ? asNum : 0;
}

export default function MarginCalculatorScreen(): React.JSX.Element {
  const theme = useTheme();
  const targetPercent = 75;

  const [conductedInput, setConductedInput] = useState<string>('');
  const [attendedInput, setAttendedInput] = useState<string>('');

  const clearInputs = () => {
    setConductedInput('');
    setAttendedInput('');
  };

  const {conducted, attended} = useMemo(() => {
    const c = Math.max(0, Math.floor(parseNumber(conductedInput)));
    const a = Math.max(0, Math.floor(parseNumber(attendedInput)));
    return {conducted: c, attended: Math.min(a, c)}; // cannot attend more than conducted
  }, [conductedInput, attendedInput]);

  const stats = useMemo(() => {
    const t = targetPercent / 100;
    const currentPercent = conducted > 0 ? (attended / conducted) * 100 : 0;

    // Max bunks allowed before falling below target
    const safeBunksRaw = (attended / t) - conducted;
    const safeBunks = Math.max(0, Math.floor(Number.isFinite(safeBunksRaw) ? safeBunksRaw : 0));

    // Classes to attend consecutively to reach target if below
    const neededIfBelowRaw = (t * conducted - attended) / (1 - t);
    const neededIfBelow = Math.max(0, Math.ceil(Number.isFinite(neededIfBelowRaw) ? neededIfBelowRaw : 0));

    return {currentPercent, safeBunks, neededIfBelow};
  }, [attended, conducted, targetPercent]);

  const percentColor = useMemo(() => {
    const p = stats.currentPercent;
    if (p >= 85) return '#30D158'; // Apple green
    if (p >= targetPercent) return '#007AFF'; // Apple blue
    return '#FF3B30'; // Apple red
  }, [stats.currentPercent, targetPercent]);

  const showWarning = attended > conducted;

  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Apple-Style Header - Fixed at Top */}
      <Animated.View 
        entering={FadeInUp.delay(100)}
        style={{paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20}}
      >
        <View>
          <AppHeader title="Attendance Calculator" edgeOffset={20} />
        </View>
      </Animated.View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{flex: 1}}
      >
        <ScrollView 
          contentContainerStyle={{paddingBottom: 40}}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View 
            entering={FadeInDown.delay(200)}
            style={{paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20}}
          >
            
            {/* Apple-style Header */}
            <View style={{
              alignItems: 'center',
              marginBottom: 8,
            }}>
              <View style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 20,
                padding: 16,
                marginBottom: 16,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <Calculator size={32} color="#FFFFFF" />
              </View>
              <Text variant="headlineSmall" style={{
                color: '#FFFFFF',
                fontWeight: '700',
                textAlign: 'center',
                marginBottom: 8,
                letterSpacing: -0.5,
              }}>
                Attendance Calculator
              </Text>
              <Text variant="bodyMedium" style={{
                color: 'rgba(255, 255, 255, 0.7)',
                textAlign: 'center',
                lineHeight: 20,
                fontWeight: '500',
              }}>
                Calculate your attendance margin and plan your classes
              </Text>
            </View>
          </Animated.View>

          {/* Apple-style Input Section */}
          <Animated.View entering={FadeInDown.delay(200)}>
            <View style={{paddingHorizontal: 20, gap: 20}}>
              {/* Input Card */}
              <View style={{
                backgroundColor: 'rgba(28, 28, 30, 0.8)',
                borderRadius: 16,
                padding: 20,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <Text variant="titleMedium" style={{
                  color: '#FFFFFF',
                  fontWeight: '600',
                  marginBottom: 20,
                  letterSpacing: -0.3,
                }}>
                  Class Information
                </Text>

                {/* Input Fields */}
                <View style={{gap: 16}}>
                  {/* Conducted Classes */}
                  <View style={{gap: 8}}>
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                      <Calendar size={18} color="#FFFFFF" />
                      <Text style={{
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: 14,
                        letterSpacing: 0.2,
                      }}>
                        Classes Conducted
                      </Text>
                    </View>
                    <TextInput
                      label="Total classes conducted"
                      mode="outlined"
                      value={conductedInput}
                      onChangeText={setConductedInput}
                      keyboardType="numeric"
                      style={{backgroundColor: 'transparent'}}
                      outlineStyle={{
                        borderColor: 'rgba(255, 255, 255, 0.12)',
                        borderRadius: 12,
                        borderWidth: 1,
                      }}
                      contentStyle={{
                        paddingVertical: Platform.OS === 'ios' ? 12 : 10,
                        fontSize: 16,
                        color: '#FFFFFF',
                      }}
                      theme={{
                        roundness: 12,
                        colors: {
                          primary: '#007AFF',
                          outline: 'rgba(255, 255, 255, 0.12)',
                          background: 'transparent',
                          onSurfaceVariant: 'rgba(255, 255, 255, 0.6)',
                          onSurface: '#FFFFFF',
                        },
                      }}
                    />
                  </View>

                  {/* Attended Classes */}
                  <View style={{gap: 8}}>
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                      <CheckCircle size={18} color="#FFFFFF" />
                      <Text style={{
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: 14,
                        letterSpacing: 0.2,
                      }}>
                        Classes Attended
                      </Text>
                    </View>
                    <TextInput
                      label="Total classes attended"
                      mode="outlined"
                      value={attendedInput}
                      onChangeText={setAttendedInput}
                      keyboardType="numeric"
                      style={{backgroundColor: 'transparent'}}
                      outlineStyle={{
                        borderColor: 'rgba(255, 255, 255, 0.12)',
                        borderRadius: 12,
                        borderWidth: 1,
                      }}
                      contentStyle={{
                        paddingVertical: Platform.OS === 'ios' ? 12 : 10,
                        fontSize: 16,
                        color: '#FFFFFF',
                      }}
                      theme={{
                        roundness: 12,
                        colors: {
                          primary: '#30D158',
                          outline: 'rgba(255, 255, 255, 0.12)',
                          background: 'transparent',
                          onSurfaceVariant: 'rgba(255, 255, 255, 0.6)',
                          onSurface: '#FFFFFF',
                        },
                      }}
                    />
                  </View>
                </View>

                {/* Clear Button */}
                {(conductedInput || attendedInput) && (
                  <Animated.View entering={FadeIn.delay(100)} style={{marginTop: 16}}>
                    <Pressable
                      onPress={clearInputs}
                      style={({pressed}) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        backgroundColor: pressed 
                          ? 'rgba(255, 255, 255, 0.1)' 
                          : 'rgba(255, 255, 255, 0.05)',
                        borderRadius: 12,
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.15)',
                      })}
                    >
                      <RotateCcw size={16} color="#FFFFFF" />
                      <Text style={{
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: 14,
                      }}>
                        Clear All
                      </Text>
                    </Pressable>
                  </Animated.View>
                )}

                {/* Warning */}
                {showWarning && (
                  <Animated.View entering={FadeIn.delay(100)} style={{
                    backgroundColor: 'rgba(255, 59, 48, 0.1)',
                    borderRadius: 12,
                    padding: 12,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 59, 48, 0.3)',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 16,
                  }}>
                    <AlertTriangle size={16} color="#FF3B30" />
                    <Text style={{
                      color: '#FF3B30',
                      fontSize: 13,
                      flex: 1,
                      lineHeight: 18,
                      fontWeight: '500',
                    }}>
                      Attended cannot exceed conducted classes
                    </Text>
                  </Animated.View>
                )}
              </View>

              {/* Summary Card */}
              <View style={{
                backgroundColor: 'rgba(28, 28, 30, 0.8)',
                borderRadius: 16,
                padding: 20,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <View style={{flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16}}>
                  <Target size={18} color="#FFFFFF" />
                  <Text style={{
                    color: '#FFFFFF',
                    fontWeight: '700',
                    fontSize: 16,
                    letterSpacing: -0.3,
                  }}>
                    Current Status
                  </Text>
                </View>

                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  borderRadius: 12,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.15)',
                }}>
                  <View style={{alignItems: 'center', flex: 1}}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 24,
                      letterSpacing: -0.5,
                    }}>
                      {conducted}
                    </Text>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 12,
                      marginTop: 2,
                      fontWeight: '500',
                    }}>
                      Conducted
                    </Text>
                  </View>
                  
                  <View style={{
                    width: 1,
                    height: 32,
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    marginHorizontal: 16,
                  }} />
                  
                  <View style={{alignItems: 'center', flex: 1}}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontWeight: '700',
                      fontSize: 24,
                      letterSpacing: -0.5,
                    }}>
                      {attended}
                    </Text>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 12,
                      marginTop: 2,
                      fontWeight: '500',
                    }}>
                      Attended
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Apple-style Results Section */}
          <Animated.View entering={FadeInDown.delay(300)}>
            <View style={{paddingHorizontal: 20, gap: 20, marginTop: 8}}>
              
              {/* Current Percentage Card */}
              <View style={{
                backgroundColor: 'rgba(28, 28, 30, 0.8)',
                borderRadius: 20,
                padding: 24,
                borderWidth: 1,
                borderColor: stats.currentPercent >= targetPercent 
                  ? 'rgba(48, 209, 88, 0.3)' 
                  : 'rgba(255, 59, 48, 0.3)',
                alignItems: 'center',
              }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 20,
                }}>
                  {stats.currentPercent >= targetPercent ? (
                    <CheckCircle2 size={24} color="#30D158" />
                  ) : (
                    <AlertTriangle size={24} color="#FF3B30" />
                  )}
                  <Text style={{
                    color: '#FFFFFF',
                    fontSize: 18,
                    fontWeight: '700',
                    letterSpacing: -0.3,
                  }}>
                    Current Attendance
                  </Text>
                </View>
                
                <View style={{
                  backgroundColor: stats.currentPercent >= targetPercent 
                    ? 'rgba(48, 209, 88, 0.15)' 
                    : 'rgba(255, 59, 48, 0.15)',
                  borderRadius: 24,
                  paddingHorizontal: 32,
                  paddingVertical: 20,
                  borderWidth: 2,
                  borderColor: stats.currentPercent >= targetPercent 
                    ? 'rgba(48, 209, 88, 0.4)' 
                    : 'rgba(255, 59, 48, 0.4)',
                  minWidth: 140,
                  alignItems: 'center',
                }}>
                  <Text style={{
                    color: stats.currentPercent >= targetPercent ? '#30D158' : '#FF3B30',
                    fontSize: 48,
                    fontWeight: '700',
                    letterSpacing: -1,
                  }}>
                    {stats.currentPercent.toFixed(1)}%
                  </Text>
                </View>
              </View>

              {/* Results Grid */}
              <View style={{gap: 16}}>
                {/* Safe Bunks Card */}
                <View style={{
                  backgroundColor: 'rgba(28, 28, 30, 0.8)',
                  borderRadius: 16,
                  padding: 20,
                  borderWidth: 1,
                  borderColor: 'rgba(48, 209, 88, 0.3)',
                }}>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 16}}>
                    <View style={{
                      backgroundColor: 'rgba(48, 209, 88, 0.15)',
                      borderRadius: 14,
                      padding: 14,
                      borderWidth: 1,
                      borderColor: 'rgba(48, 209, 88, 0.3)',
                    }}>
                      <TrendingUp size={24} color="#30D158" />
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={{
                        color: '#FFFFFF',
                        fontWeight: '700',
                        fontSize: 16,
                        marginBottom: 4,
                        letterSpacing: -0.3,
                      }}>
                        Safe Bunks Available
                      </Text>
                      <Text style={{
                        color: 'rgba(255, 255, 255, 0.7)',
                        fontSize: 13,
                        lineHeight: 18,
                        fontWeight: '500',
                      }}>
                        Classes you can miss safely
                      </Text>
                    </View>
                    <View style={{
                      backgroundColor: 'rgba(48, 209, 88, 0.15)',
                      borderRadius: 14,
                      paddingHorizontal: 20,
                      paddingVertical: 16,
                      borderWidth: 1,
                      borderColor: 'rgba(48, 209, 88, 0.4)',
                      minWidth: 70,
                      alignItems: 'center',
                    }}>
                      <Text style={{
                        color: '#30D158',
                        fontWeight: '700',
                        fontSize: 24,
                        letterSpacing: -0.5,
                      }}>
                        {stats.safeBunks}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Required Classes Card */}
                <View style={{
                  backgroundColor: 'rgba(28, 28, 30, 0.8)',
                  borderRadius: 16,
                  padding: 20,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 149, 0, 0.3)',
                }}>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 16}}>
                    <View style={{
                      backgroundColor: 'rgba(255, 149, 0, 0.15)',
                      borderRadius: 14,
                      padding: 14,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 149, 0, 0.3)',
                    }}>
                      <TrendingDown size={24} color="#FF9500" />
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={{
                        color: '#FFFFFF',
                        fontWeight: '700',
                        fontSize: 16,
                        marginBottom: 4,
                        letterSpacing: -0.3,
                      }}>
                        Required Classes
                      </Text>
                      <Text style={{
                        color: 'rgba(255, 255, 255, 0.7)',
                        fontSize: 13,
                        lineHeight: 18,
                        fontWeight: '500',
                      }}>
                        To reach {targetPercent}% attendance
                      </Text>
                    </View>
                    <View style={{
                      backgroundColor: 'rgba(255, 149, 0, 0.15)',
                      borderRadius: 14,
                      paddingHorizontal: 20,
                      paddingVertical: 16,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 149, 0, 0.4)',
                      minWidth: 70,
                      alignItems: 'center',
                    }}>
                      <Text style={{
                        color: '#FF9500',
                        fontWeight: '700',
                        fontSize: 24,
                        letterSpacing: -0.5,
                      }}>
                        {stats.neededIfBelow}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Summary Information */}
              <View style={{
                backgroundColor: 'rgba(28, 28, 30, 0.8)',
                borderRadius: 16,
                padding: 20,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              }}>
                <View style={{flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16}}>
                  <View style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    borderRadius: 8,
                    padding: 8,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.15)',
                  }}>
                    <Target size={16} color="#FFFFFF" />
                  </View>
                  <Text style={{
                    color: '#FFFFFF',
                    fontWeight: '700',
                    fontSize: 16,
                    letterSpacing: -0.3,
                  }}>
                    Analysis Summary
                  </Text>
                </View>
                
                <View style={{gap: 12}}>
                  <View style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
                  }}>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 14,
                      fontWeight: '500',
                    }}>
                      Safe bunks at {targetPercent}%
                    </Text>
                    <Text style={{
                      color: '#30D158',
                      fontWeight: '700',
                      fontSize: 14,
                    }}>
                      {stats.safeBunks} classes
                    </Text>
                  </View>
                  
                  <View style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
                  }}>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 14,
                      fontWeight: '500',
                    }}>
                      Classes to reach {targetPercent}%
                    </Text>
                    <Text style={{
                      color: '#FF9500',
                      fontWeight: '700',
                      fontSize: 14,
                    }}>
                      {stats.neededIfBelow} classes
                    </Text>
                  </View>
                  
                  <View style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 8,
                  }}>
                    <Text style={{
                      color: 'rgba(255, 255, 255, 0.7)',
                      fontSize: 14,
                      fontWeight: '500',
                    }}>
                      Current status
                    </Text>
                    <Text style={{
                      color: stats.currentPercent >= targetPercent ? '#30D158' : '#FF3B30',
                      fontWeight: '700',
                      fontSize: 14,
                    }}>
                      {stats.currentPercent >= targetPercent ? "Above target" : "Below target"}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </DecorBackground>
  );
}


