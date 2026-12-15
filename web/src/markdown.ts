import createDOMPurify from "dompurify";
import MarkdownIt from "markdown-it";

/**
 * Markdown in a Transcript (ticket 141): the Owner's messages and Claude's replies, rendered to
 * sanitised HTML, as k-bench does. Raw HTML in the text stays text, images stay links (one
 * would load as the Reading view opens), and only http and https addresses become links,
 * opened in a new tab; a file path, or a bare name such as `plan.md`, stays text. An address on
 * the Host's own loopback opens through the Preview (`linkTarget`).
 */
const markdown = new MarkdownIt({ html: false, linkify: true });
// Only addresses with their scheme: `notes/plan.md` would otherwise link to the `.md` domain.
markdown.linkify.set({ fuzzyLink: false, fuzzyEmail: false, fuzzyIP: false });
markdown.disable("image");

/** Whether `address` is a web address, the only kind a Transcript links. */
function isWebAddress(address: string): boolean {
  try {
    const { protocol } = new URL(address);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** The Host's own loopback, as a dev server prints its address. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/**
 * Where a link opens: an address on the Host's own loopback, with a port, opens through
 * k-factory's Preview (ticket 654, ADR 0064), since the phone's own loopback has nothing on
 * it; any other address opens as it is.
 */
export function linkTarget(address: string): string {
  const url = new URL(address);
  if (!LOOPBACK.has(url.hostname) || url.port === "") return address;
  return `/preview/${url.port}${url.pathname}${url.search}${url.hash}`;
}

// Its own instance, so its hook touches nothing else that sanitises.
const purify = createDOMPurify(window);
purify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName !== "A") return;
  const address = node.getAttribute("href");
  if (address !== null && isWebAddress(address)) {
    node.setAttribute("href", linkTarget(address));
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  } else {
    node.removeAttribute("href");
  }
});

/** `text` as Markdown, rendered to sanitised HTML. */
export function renderMarkdown(text: string): string {
  return purify.sanitize(markdown.render(text));
}
