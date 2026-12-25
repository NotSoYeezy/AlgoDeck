import streamDeck from "@elgato/streamdeck";
import { kinds } from "./actions/catalog.ts";
import { Deck } from "./actions/deck.ts";
import { Store, dataPath } from "./database/store.ts";
import { Practice } from "./services/practice.ts";
import { dashboard } from "./dashboard/server.ts";
import { notify } from "./integrations/notify.ts";
import seed from "../datasets/catalog.json" with { type: "json" };
const store = new Store(dataPath(), seed);
const app = new Practice(store);
app.tick(Date.now());
let server: ReturnType<typeof dashboard> | undefined;
const deck = new Deck(
  app,
  async () => {
    try {
      return (await (server ??= dashboard(app))).url;
    } catch (e) {
      server = undefined;
      throw e;
    }
  },
  notify,
);
for (const kind of kinds) deck.register(kind);
await streamDeck.connect();
