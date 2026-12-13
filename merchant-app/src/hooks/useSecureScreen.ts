import { useContext, useEffect, useState } from 'react';
import { NativeModules, Platform } from 'react-native';
import { NavigationContext } from '@react-navigation/native';

/**
 * Blocks screenshots and screen recording (Android FLAG_SECURE) while the
 * calling component shows a secret: PIN entry, a one-time code, a new API key
 * (review B6, E14).
 *
 * Only these screens, not the whole app: with the whole window secure every
 * capture is black, and Google Play's review rejected the app as one that
 * never loads. The app-switcher preview is hidden everywhere by MainActivity
 * (SecureWindow.kt); on iOS that is a blur, and this hook does nothing.
 *
 * Holds while the component is mounted, `active` is true and its screen is
 * focused, so a PIN screen left underneath the next one stops blocking it.
 * Outside a navigator (the app-lock gate) it holds while mounted.
 */
export function useSecureScreen(active: boolean = true): void {
  const navigation = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => navigation?.isFocused() ?? true);

  useEffect(() => {
    if (!navigation) return undefined;
    setFocused(navigation.isFocused());
    const offFocus = navigation.addListener('focus', () => setFocused(true));
    const offBlur = navigation.addListener('blur', () => setFocused(false));
    return () => {
      offFocus();
      offBlur();
    };
  }, [navigation]);

  useEffect(() => (active && focused ? hold() : undefined), [active, focused]);
}

const native: { setSecure(secure: boolean): void } | undefined =
  Platform.OS === 'android' ? NativeModules.SecureScreen : undefined;

if (Platform.OS === 'android' && !native) {
  // MainApplication registers SecureScreenPackage; without it nothing is protected.
  console.warn('SecureScreen native module missing: PIN and code screens can be captured');
}

/** How many mounted components want the window secure. */
let holders = 0;

function hold(): () => void {
  holders += 1;
  if (holders === 1) native?.setSecure(true);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) native?.setSecure(false);
  };
}
