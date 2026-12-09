import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { reportError } from '@/lib/crash';
import { colors } from '@/lib/theme';

/** Keeps one part of a screen from taking the rest down: if it fails to draw, it's left out and reported. */
export class Contained extends Component<{ where: string; children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, { where: this.props.where, componentStack: info.componentStack });
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

/** The whole-screen fallback for expo-router's ErrorBoundary: plain views only, so it can't fail the same way. */
export function ScreenError({ error, retry, where }: { error: Error; retry: () => Promise<void>; where: string }) {
  useEffect(() => { reportError(error, { where }); }, [error, where]);
  return <View style={styles.screen}>
    <Text style={styles.title}>Something went wrong</Text>
    <Text style={styles.body}>This screen couldn’t load. Try again, and if it keeps happening, close and reopen Jump.</Text>
    <Pressable onPress={() => void retry()} style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]} accessibilityRole="button">
      <Text style={styles.buttonText}>Try again</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.paper },
  title: { fontSize: 20, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: colors.ink2, textAlign: 'center', marginTop: 8 },
  button: { marginTop: 24, borderRadius: 999, backgroundColor: colors.ink, paddingHorizontal: 24, paddingVertical: 12 },
  buttonText: { fontSize: 15, fontWeight: '700', color: colors.paper },
});
