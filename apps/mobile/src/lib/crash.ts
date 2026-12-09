import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { post } from './api';

const sent = new Set<string>();

/**
 * Sends an error the app survived to the API's log, once per message per launch, so a failure on a phone
 * we can't test on (a new iOS, a reviewer's device) still tells us what broke.
 */
export function reportError(error: unknown, context: { where: string; fatal?: boolean; componentStack?: string | null }) {
  const failure = error instanceof Error ? error : new Error(String(error));
  const key = `${context.where}:${failure.message}`;
  if (sent.has(key) || sent.size >= 20) return;
  sent.add(key);
  try {
    void post('/client-errors', {
      message: failure.message,
      stack: failure.stack,
      componentStack: context.componentStack ?? undefined,
      where: context.where,
      fatal: Boolean(context.fatal),
      platform: Platform.OS,
      os: String(Platform.Version),
      build: `${Constants.expoConfig?.version ?? '?'} (${Platform.OS === 'ios' ? Constants.expoConfig?.ios?.buildNumber : Constants.expoConfig?.android?.versionCode})`,
    }).catch(() => undefined);
  } catch { /* reporting must never fail the app */ }
}

type Handler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsShape = { getGlobalHandler(): Handler; setGlobalHandler(handler: Handler): void };

/**
 * In a release build React Native turns an uncaught JS error into a native abort: the app closes. Errors
 * that reach here (a timer or event handler throwing) are reported and the app carries on instead; render
 * errors are caught first by the error boundaries.
 */
export function installCrashGuard() {
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsShape }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    reportError(error, { where: 'global', fatal: isFatal });
    if (__DEV__ || !isFatal) previous(error, isFatal);
  });
}
