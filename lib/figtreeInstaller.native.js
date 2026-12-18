/**
 * Installs the Figtree-aware Text / TextInput on iOS and Android.
 *
 * Metro (Expo SDK 58) emits ES module exports as read-only getters, so the
 * `default` export of react-native/Libraries/Text/Text cannot be replaced. App code
 * and libraries read these components through the `react-native` index object
 * (compiled to `_reactNative.Text`), whose properties are configurable getters, so we
 * override them there. Replacing the deep module export is kept as a best effort for
 * bundlers that emit writable exports.
 */
const defineGetter = (obj, key, value) => {
  try {
    Object.defineProperty(obj, key, {
      configurable: true,
      enumerable: true,
      get: () => value,
    });
  } catch (_) {}
  try {
    return obj[key] === value;
  } catch (_) {
    return false;
  }
};

export function installFigtreeOnNative(wrapComponent, replaceDefaultExport) {
  const RN = require("react-native");
  const textMod = require("react-native/Libraries/Text/Text");
  const inputMod = require("react-native/Libraries/Components/TextInput/TextInput");

  // Capture the originals once; the wrappers render these directly (no recursion).
  const WrappedText = wrapComponent(textMod.default, { providesContext: true });
  const WrappedInput = wrapComponent(inputMod.default, { providesContext: false });

  const textOk = defineGetter(RN, "Text", WrappedText);
  const inputOk = defineGetter(RN, "TextInput", WrappedInput);

  // Best effort for deep imports (works only when the export is writable).
  replaceDefaultExport(textMod, WrappedText);
  replaceDefaultExport(inputMod, WrappedInput);

  if (!textOk || !inputOk) {
    console.warn("[figtreeFonts] Could not install Figtree weight mapping; falling back to Figtree Regular.");
  } else if (__DEV__) {
    console.log("[figtreeFonts] Figtree weight mapping active (static Regular/Medium/SemiBold/Bold files).");
  }
}
