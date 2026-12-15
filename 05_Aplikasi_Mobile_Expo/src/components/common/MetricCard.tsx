import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../hooks/useTheme';

interface MetricCardProps {
  label: string;
  value: string;
  variant?: 'amber' | 'emerald' | 'rose' | 'default';
  accessibilityLabel?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  variant = 'default',
  accessibilityLabel,
}) => {
  const theme = useTheme();

  let valueColor = theme.textPrimary;
  let bgHighlight = theme.bgCard;
  let borderColor = theme.borderSubtle;

  if (variant === 'amber') {
    valueColor = theme.warningText;
    borderColor = theme.warningBorder;
    bgHighlight = theme.warningSoft;
  } else if (variant === 'emerald') {
    valueColor = theme.accentText;
    borderColor = theme.accentBorder;
    bgHighlight = theme.accentSoft;
  } else if (variant === 'rose') {
    valueColor = theme.dangerText;
    borderColor = theme.dangerBorder;
    bgHighlight = theme.dangerSoft;
  }

  return (
    <View style={[styles.card, { borderColor, backgroundColor: bgHighlight }]}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>{label}</Text>
      <Text
        style={[styles.value, { color: valueColor }]}
        accessibilityLabel={accessibilityLabel || value}
      >
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  value: {
    fontSize: 14,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
});
