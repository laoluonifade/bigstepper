import * as Location from 'expo-location';
import { Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';
import { ask } from './dialog';
import type { ActivityKind } from './recorder';

type Problem = { title: string; message: string };

/**
 * Asks for location (and on iPhone "Always", and Motion & Fitness for steps) before the countdown, the
 * first time they're needed. A "Don't Allow" is respected: only missing location stops the start, since
 * distance can't be measured without it, and nothing pushes the runner to Settings to change their mind.
 */
async function blocker(kind: ActivityKind): Promise<Problem | null> {
  if (!(await Location.hasServicesEnabledAsync().catch(() => true))) {
    return { title: 'Location Services are off', message: 'Jump needs location to measure your distance.' };
  }
  let foreground = await Location.getForegroundPermissionsAsync();
  if (foreground.status !== 'granted' && foreground.canAskAgain) foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== 'granted') {
    return { title: 'Location is off for Jump', message: 'Jump needs location to measure your distance, so it can’t record this activity.' };
  }
  if (Platform.OS === 'ios') {
    const background = await Location.getBackgroundPermissionsAsync().catch(() => null);
    if (background && background.status !== 'granted' && background.canAskAgain) await Location.requestBackgroundPermissionsAsync().catch(() => null);
  }
  if (kind !== 'cycle') {
    const motion = await Pedometer.getPermissionsAsync().catch(() => null);
    if (motion && !motion.granted && motion.canAskAgain) await Pedometer.requestPermissionsAsync().catch(() => null);
  }
  return null;
}

/** True when it's fine to start: location is available. */
export async function readyToRecord(kind: ActivityKind): Promise<boolean> {
  const problem = await blocker(kind).catch(() => null);
  if (!problem) return true;
  await ask({ title: problem.title, message: problem.message, actions: [], cancelLabel: 'OK' });
  return false;
}
