import { Redirect } from "expo-router";

// Component catalogue, development only. In production __DEV__ is the constant false, so Metro folds this to the
// redirect before collecting modules: the catalogue is not in the published bundle and the route goes home.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a static import would put the catalogue in the published bundle
export default __DEV__ ? require("@/src/dev/KitCatalog").default : function NotAvailable() { return <Redirect href="/" />; };
