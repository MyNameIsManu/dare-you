import { useEffect } from "react";
import {
  Dimensions,
  Keyboard,
  Platform,
  type KeyboardEvent,
} from "react-native";
import {
  Easing,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

/** Close to the iOS keyboard's own animation curve */
const KEYBOARD_EASING = Easing.bezier(0.17, 0.59, 0.4, 0.77);

/**
 * How much of the screen the keyboard covers from the bottom, animated in
 * step with the keyboard. Use it as bottom padding for a bar that sits on
 * top of the keyboard (e.g. a comment input at the bottom of a screen).
 *
 * iOS only: Android resizes the window for the keyboard itself, and on the
 * web the browser does. Elsewhere the value stays 0.
 */
export function useKeyboardInset(): SharedValue<number> {
  const inset = useSharedValue(0);

  useEffect(() => {
    if (Platform.OS !== "ios") return;

    const animateTo = (height: number, event: KeyboardEvent) => {
      inset.set(
        withTiming(Math.max(0, height), {
          duration: event.duration || 250,
          easing: KEYBOARD_EASING,
        }),
      );
    };

    const subscriptions = [
      // Covered part = from the keyboard's top edge to the bottom of the
      // screen (when closing, the frame moves off screen but keeps its height)
      Keyboard.addListener("keyboardWillChangeFrame", (e) =>
        animateTo(
          Dimensions.get("window").height - e.endCoordinates.screenY,
          e,
        ),
      ),
      Keyboard.addListener("keyboardWillHide", (e) => animateTo(0, e)),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, [inset]);

  return inset;
}
