// esbuild injects the self-contained reader into the bookmark link.
declare const NEETCODE_READER: string;
const origin = "https://neetcode.io";
export function setupNeetCode(preview: (links: string[]) => void) {
  const status = document.getElementById("nc-status")!;
  const button = document.getElementById("nc-open") as HTMLButtonElement;
  const list = document.getElementById("nc-list") as HTMLSelectElement;
  const bookmark = document.getElementById("nc-bookmark") as HTMLAnchorElement;
  bookmark.href = "javascript:" + encodeURIComponent(NEETCODE_READER);
  bookmark.onclick = (event) => {
    event.preventDefault();
    status.textContent =
      "Drag this link to your bookmarks bar, then click the saved bookmark on the NeetCode page.";
  };
  let cancel = () => {};
  button.onclick = () => {
    cancel();
    const id = list.value;
    const request = crypto.randomUUID();
    const tab = window.open(origin + "/practice/practice/" + id, "_blank");
    if (!tab) {
      status.textContent = "Allow pop-ups for this dashboard and retry.";
      return;
    }
    status.textContent =
      "Waiting for NeetCode. Once your solved count appears, click the AlgoDeck bookmark in that tab.";
    button.textContent = "Reopen NeetCode";
    const deadline = Date.now() + 5 * 60000;
    const poll = setInterval(() => {
      if (tab.closed || Date.now() > deadline) {
        cancel();
        status.textContent =
          "Import closed or timed out. Open NeetCode to start again.";
        return;
      }
      tab.postMessage({ type: "algodeck:request", request, list: id }, origin);
    }, 500);
    function receive(event: MessageEvent) {
      const payload = event.data;
      if (
        event.source !== tab ||
        event.origin !== origin ||
        payload?.type !== "algodeck:solved" ||
        payload.request !== request ||
        payload.list !== id
      )
        return;
      cancel();
      if (typeof payload.error === "string") {
        status.textContent = payload.error.slice(0, 200);
        return;
      }
      const links: unknown = payload.links;
      if (
        !Array.isArray(links) ||
        links.length > 250 ||
        !links.every(
          (v) =>
            typeof v === "string" &&
            /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]{1,200}\/$/.test(v),
        )
      ) {
        status.textContent = "Unexpected response. No changes were made.";
        return;
      }
      status.textContent = links.length
        ? links.length + " solved on NeetCode. Review the matches below."
        : "No solves found. Verify the list and account, then retry.";
      preview(links);
    }
    cancel = () => {
      clearInterval(poll);
      window.removeEventListener("message", receive);
      button.textContent = "Open NeetCode";
    };
    window.addEventListener("message", receive);
  };
}
