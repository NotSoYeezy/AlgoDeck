import { Store } from "../src/database/store.ts";
import { Practice } from "../src/services/practice.ts";
import { dashboard } from "../src/dashboard/server.ts";
import { pluginId } from "../src/actions/catalog.ts";
import seed from "../datasets/catalog.json" with { type: "json" };
const app = new Practice(new Store(":memory:", seed));
console.log((await dashboard(app, pluginId + ".sdPlugin/dashboard")).url);
