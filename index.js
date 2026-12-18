// Must stay first: maps Figtree fontWeight to bundled static font files before any Text is created.
import './lib/installFigtreeWeights';
import 'react-native-gesture-handler';
// Defines the WebEngage background-push task; TaskManager tasks must exist before the app mounts.
import './lib/webengagePush';
import 'expo-router/entry';
