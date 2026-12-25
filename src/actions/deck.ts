import streamDeck, {
  SingletonAction,
  type WillAppearEvent,
  type WillDisappearEvent,
  type DidReceiveSettingsEvent,
  type KeyDownEvent,
} from "@elgato/streamdeck";
import { isStatistic, pluginId, type Kind } from "./catalog.ts";
import type { Practice } from "../services/practice.ts";
import type { BrowserBridge } from "../integrations/browser-bridge.ts";
import type { Settings } from "../domain/model.ts";
import { bar, face, svg } from "../rendering/keys.ts";
import { dateKey } from "../services/statistics.ts";
type Visible = {
  action: WillAppearEvent["action"];
  settings: Settings;
  kind: Kind;
  previous?: string;
  error?: string;
  until?: number;
};

export class Deck {
  app: Practice;
  openDashboard: () => Promise<string>;
  notify: (message: string) => void;
  private visible = new Map<string, Visible>();
  private timer?: NodeJS.Timeout;
  private previousMinute = -1;
  private previousDay = "";
  private unsubscribe: () => void;
  private bridge: BrowserBridge;
  constructor(
    app: Practice,
    openDashboard: () => Promise<string>,
    notify: (message: string) => void,
    bridge: BrowserBridge,
  ) {
    this.bridge = bridge;
    this.app = app;
    this.openDashboard = openDashboard;
    this.notify = notify;
    this.unsubscribe = app.subscribe(() => {
      this.refresh();
      this.syncClock();
    });
    this.syncClock();
  }
  register(kind: Kind) {
    streamDeck.actions.registerAction(new Handler(kind, this));
  }
  async track() {
    if (this.app.state.active) throw Error("Finish first");
    if (this.bridge.status !== "Connected")
      return (await this.openDashboard()) + "#pair";
    const tab = await this.bridge.current();
    if (!this.app.trackTab(tab))
      return (
        (await this.openDashboard()) + "#track/" + tab.site + "/" + tab.slug
      );
  }
  show(v: Visible) {
    this.visible.set(v.action.id, v);
    this.draw(v);
    this.syncClock();
  }
  hide(id: string) {
    this.visible.delete(id);
    this.syncClock();
  }
  configure(id: string, settings: Settings) {
    const v = this.visible.get(id);
    if (v) {
      v.settings = settings;
      v.error = undefined;
      this.draw(v);
    }
  }
  fail(id: string, e: unknown) {
    const v = this.visible.get(id);
    if (v) {
      v.error = e instanceof Error ? e.message : "Try again";
      v.until = Date.now() + 2200;
      this.draw(v);
    }
  }
  private syncClock() {
    const s = this.app.state;
    const needed = this.visible.size || s.active?.mock || s.pomo?.since != null;
    if (!needed && this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    if (needed && !this.timer)
      this.timer = setInterval(() => {
        try {
          const now = Date.now(),
            notice = this.app.tick(now);
          if (notice) this.notify(notice);
          const minute = Math.floor(now / 60000);
          const minuteChanged = minute !== this.previousMinute;
          this.previousMinute = minute;
          const today = dateKey(now, this.app.state.preferences.zone);
          if (this.previousDay !== today) {
            this.previousDay = today;
            this.refresh();
          } else
            for (const v of this.visible.values()) {
              const timer = [
                "timer",
                "pause",
                "mock",
                "pomodoro",
                "track",
              ].includes(v.kind);
              const barTimer =
                v.kind === "infobar" &&
                ["Session", "Pomodoro", "Mock"].includes(
                  v.settings.view || "Session",
                );
              if (
                v.error ||
                timer ||
                barTimer ||
                (minuteChanged &&
                  ["study", "queue", "infobar"].includes(v.kind))
              )
                this.draw(v);
            }
        } catch (e) {
          streamDeck.logger.error(String(e));
        }
      }, 1000);
  }
  private refresh() {
    for (const v of this.visible.values()) this.draw(v);
  }
  private draw(v: Visible) {
    const { kind, action, settings } = v,
      now = Date.now(),
      s = this.app.state;
    if ((v.until ?? 0) < now) v.error = undefined;
    if (action.isKey()) {
      const data = v.error
        ? { title: "AlgoDeck", value: v.error }
        : face(kind, s, settings, now);
      const style = v.error
        ? { color: "#ff6577" }
        : s.active?.mock &&
            [
              "topic",
              "topicprogress",
              "random",
              "next",
              "review",
              "weakest",
              "company",
            ].includes(kind)
          ? { color: settings.color }
          : settings;
      const image = svg(kind, data, style);
      if (v.previous === image) return;
      v.previous = image;
      void action
        .setImage(
          "data:image/svg+xml;base64," + Buffer.from(image).toString("base64"),
        )
        .catch((e) => {
          v.previous = undefined;
          streamDeck.logger.error(String(e));
        });
    } else if (action.isNeoInfobar()) {
      const feedback = bar(s, settings, now);
      const key = JSON.stringify(feedback);
      if (v.previous === key) return;
      v.previous = key;
      void action.setFeedback(feedback).catch((e) => {
        v.previous = undefined;
        streamDeck.logger.error(String(e));
      });
    }
  }
  close() {
    clearInterval(this.timer);
    this.unsubscribe();
    this.visible.clear();
  }
}
class Handler extends SingletonAction<Settings> {
  override readonly manifestId: string;
  kind: Kind;
  deck: Deck;
  constructor(kind: Kind, deck: Deck) {
    super();
    this.manifestId = pluginId + "." + kind;
    this.kind = kind;
    this.deck = deck;
  }
  override async onWillAppear({ action, payload }: WillAppearEvent<Settings>) {
    if (action.isNeoInfobar()) await action.setFeedbackLayout("neo.json");
    this.deck.show({ action, settings: payload.settings, kind: this.kind });
  }
  override onWillDisappear({ action }: WillDisappearEvent<Settings>) {
    this.deck.hide(action.id);
  }
  override onDidReceiveSettings({
    action,
    payload,
  }: DidReceiveSettingsEvent<Settings>) {
    this.deck.configure(action.id, payload.settings);
  }
  override async onKeyDown({ action, payload }: KeyDownEvent<Settings>) {
    try {
      this.deck.configure(action.id, payload.settings);
      const url =
        this.kind === "track"
          ? await this.deck.track()
          : this.kind === "dashboard" || isStatistic(this.kind)
            ? await this.deck.openDashboard()
            : this.deck.app.press(this.kind, payload.settings);
      if (url) await streamDeck.system.openUrl(url);
      else if (!["timer", "pause", "pomodoro"].includes(this.kind))
        await action.showOk();
    } catch (e) {
      this.deck.fail(action.id, e);
      await action.showAlert();
    }
  }
}
