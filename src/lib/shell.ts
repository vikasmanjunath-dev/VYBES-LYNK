import { registerPlugin } from '@capacitor/core';

/** Small native helpers of the Android app (android/app/src/main/java/com/vybeslynk/app/ShellPlugin.java). Absent on
 *  iOS and the web, where each call rejects. */
export const Shell = registerPlugin<{
  /** Opens a cached file in the app that handles its type. */
  open(o: { uri: string; type: string }): Promise<void>;
  /** Colours the strips behind the status and navigation bars. */
  paint(o: { color: string }): Promise<void>;
}>('Shell');
