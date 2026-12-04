import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface RequestErrorStateProps {
  message?: string;
  onRetry: () => void;
}

const RequestErrorState: React.FC<RequestErrorStateProps> = ({
  message = 'Could not load this information.',
  onRetry,
}) => (
  <View style={styles.container}>
    <Text style={styles.message}>{message}</Text>
    <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
      <Text style={styles.buttonText}>Try again</Text>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  message: { color: '#475569', textAlign: 'center' },
  button: { backgroundColor: '#2563eb', borderRadius: 6, paddingHorizontal: 16, paddingVertical: 10 },
  buttonText: { color: '#fff', fontWeight: '600' },
});

export default RequestErrorState;
