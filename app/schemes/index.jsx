import { Redirect } from "expo-router";

// Legacy duplicate route: redirect /schemes (including deep links from website URLs)
// to the live Vault of Dreams tab screen.
export default function SchemesRedirect() {
  return <Redirect href="/(tabs)/schemes" />;
}
