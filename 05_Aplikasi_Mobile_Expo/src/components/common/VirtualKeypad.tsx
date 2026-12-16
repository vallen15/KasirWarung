import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';

interface VirtualKeypadProps {
  pinValue: string;
  isLocked?: boolean;
  isDisabled?: boolean;
  lockoutRemaining?: number;
  onPressDigit: (digit: string) => void;
  onPressClear: () => void;
  onPressBackspace: () => void;
}

export const VirtualKeypad: React.FC<VirtualKeypadProps> = ({
  pinValue,
  isLocked = false,
  isDisabled = false,
  lockoutRemaining = 0,
  onPressDigit,
  onPressClear,
  onPressBackspace,
}) => {
  const theme = useTheme();
  const isBlocked = isLocked || isDisabled;
  const keys = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['C', '0', 'DEL'],
  ];

  return (
    <View style={styles.container}>
      <View style={styles.dotsContainer}>
        {[0, 1, 2, 3].map((idx) => {
          const isFilled = idx < pinValue.length;
          return (
            <View
              key={idx}
              style={[
                styles.dot,
                isFilled
                  ? {
                      backgroundColor: theme.accent,
                      borderWidth: 2,
                      borderColor: theme.accent,
                      transform: [{ scale: 1.15 }],
                    }
                  : {
                      borderWidth: 2,
                      borderColor: theme.borderMedium,
                      backgroundColor: 'transparent',
                    },
              ]}
            />
          );
        })}
      </View>

      {isLocked && (
        <View
          style={[
            styles.lockoutBadge,
            { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
          ]}
        >
          <Ionicons name="lock-closed" size={14} color={theme.dangerText} />
          <Text style={[styles.lockoutText, { color: theme.dangerText }]}>
            Akses Diblokir! Sisa waktu: {lockoutRemaining} detik (AC-3.3)
          </Text>
        </View>
      )}

      <View style={styles.grid}>
        {keys.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.row}>
            {row.map((k) => {
              const isClear = k === 'C';
              const isBackspace = k === 'DEL';
              const isSpecial = isClear || isBackspace;

              return (
                <Pressable
                  key={k}
                  disabled={isBlocked}
                  onPress={() => {
                    if (isBlocked) return;
                    if (isClear) onPressClear();
                    else if (isBackspace) onPressBackspace();
                    else onPressDigit(k);
                  }}
                  accessible={true}
                  accessibilityLabel={isBackspace ? '⌫' : k}
                  testID={`keypad-btn-${k}`}
                  style={({ pressed }) => [
                    styles.keyButton,
                    {
                      backgroundColor: pressed
                        ? theme.accentSoft
                        : isSpecial
                        ? theme.bgSurface
                        : theme.bgElevated,
                      borderColor: pressed ? theme.accent : theme.borderSubtle,
                      opacity: isBlocked ? 0.45 : 1,
                    },
                  ]}
                >
                  {isBackspace ? (
                    <View style={styles.specialBtnInner}>
                      <Ionicons
                        name="backspace-outline"
                        size={20}
                        color={isBlocked ? theme.textMuted : theme.dangerText}
                      />
                      <Text
                        style={[
                          styles.specialSubText,
                          { color: isBlocked ? theme.textMuted : theme.dangerText },
                        ]}
                      >
                        Hapus
                      </Text>
                    </View>
                  ) : isClear ? (
                    <View style={styles.specialBtnInner}>
                      <Text
                        style={[
                          styles.keyText,
                          {
                            color: isBlocked ? theme.textMuted : theme.textSecondary,
                            fontSize: 16,
                          },
                        ]}
                      >
                        C
                      </Text>
                      <Text
                        style={[
                          styles.specialSubText,
                          { color: isBlocked ? theme.textMuted : theme.textMuted },
                        ]}
                      >
                        Reset
                      </Text>
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.keyText,
                        {
                          color: isBlocked ? theme.textMuted : theme.textPrimary,
                          fontSize: 22,
                        },
                      ]}
                    >
                      {k}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 8,
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 14,
    height: 24,
    alignItems: 'center',
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  lockoutBadge: {
    width: 252,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  lockoutText: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
  grid: {
    width: 252,
    gap: 10,
  },
  row: {
    width: 252,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  keyButton: {
    width: 76,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  keyText: {
    fontWeight: '800',
  },
  specialBtnInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  specialSubText: {
    fontSize: 9,
    fontWeight: '700',
  },
});
