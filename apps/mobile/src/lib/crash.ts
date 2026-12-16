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
type ExceptionsManagerShape = { handleException(error: unknown, isFatal: boolean): void };

/**
 * In a release build React Native turns a fatal JS error into a native abort: the app closes. Every fatal
 * error goes through ExceptionsManager.handleException, both uncaught throws (timers, event handlers) and
 * render errors no error boundary caught (React calls it directly, skipping the global handler). Release
 * builds report them to the API and pass them on as non-fatal, so the app logs them and keeps running.
 */
export function installCrashGuard() {
  if (__DEV__) return;
  try {
    const manager = (require('react-native/Libraries/Core/ExceptionsManager') as { default: ExceptionsManagerShape }).default;
    const handle = manager.handleException.bind(manager);
    manager.handleException = (error, isFatal) => {
      reportError(error, { where: 'exception', fatal: isFatal });
      try { handle(error, false); } catch { /* never let reporting close the app */ }
    };
  } catch { /* fall back to the global handler below */ }
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsShape }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    reportError(error, { where: 'global', fatal: isFatal });
    try { previous(error, false); } catch { /* never let reporting close the app */ }
  });
}
