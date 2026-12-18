// Side-effect module: imported first in index.js so every Text / TextInput
// (including Animated.Text built by other libraries) gets the Figtree weight mapping.
import { installFigtreeWeights } from './figtreeFonts';

installFigtreeWeights();
