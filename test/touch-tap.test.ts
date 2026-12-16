// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { touchScrolls } from "../web/src/touchScroll.ts";

/** A touch event as touchScrolls reads it: the fingers down, and the ones that lifted. */
function touchEvent(type: string, y: number | undefined, lifted?: number) {
  const event = new Event(type, { cancelable: true });
  const at = (clientY: number) => ({ clientX: 10, clientY }) as Touch;
  Object.assign(event, {
    touches: y === undefined ? [] : [at(y)],
    changedTouches: lifted === undefined ? [] : [at(lifted)],
  });
  return event;
}

/** Ticket 680: a tap on a link opens it even when the finger rolls a little as it lifts. */
test("a tap that drifts a few pixels is still offered to the tap handler", () => {
  const element = document.createElement("div");
  const tap = vi.fn(() => true);
  const stop = touchScrolls(element, { lineHeight: () => 17, scroll: () => {} }, tap);
  element.dispatchEvent(touchEvent("touchstart", 100));
  element.dispatchEvent(touchEvent("touchmove", 98));
  element.dispatchEvent(touchEvent("touchmove", 96));
  const end = touchEvent("touchend", undefined, 96);
  element.dispatchEvent(end);
  stop();
  expect(tap).toHaveBeenCalledOnce();
  expect(end.defaultPrevented).toBe(true);
});

test("a flick is not a tap", () => {
  const element = document.createElement("div");
  const tap = vi.fn(() => true);
  const stop = touchScrolls(element, { lineHeight: () => 17, scroll: () => {} }, tap);
  element.dispatchEvent(touchEvent("touchstart", 100));
  element.dispatchEvent(touchEvent("touchmove", 85));
  element.dispatchEvent(touchEvent("touchmove", 70));
  element.dispatchEvent(touchEvent("touchend", undefined, 70));
  stop();
  expect(tap).not.toHaveBeenCalled();
});
