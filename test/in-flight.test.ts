import { expect, test } from "vitest";
import { InFlight } from "../src/server/in-flight.ts";

test("settled waits for every running call to finish", async () => {
  const requests = new InFlight();
  let finish = () => {};
  const call = requests.wrap(
    () => new Promise<string>((done) => (finish = () => done("ok"))),
  );
  const answer = call();
  let settled = false;
  const settling = requests.settled(5_000).then(() => {
    settled = true;
  });
  await Promise.resolve();
  expect(settled).toBe(false);
  finish();
  await settling;
  expect(await answer).toBe("ok");
});

test("settled gives up on a call that never finishes once the deadline passes", async () => {
  const requests = new InFlight();
  void requests.wrap(() => new Promise<never>(() => {}))();
  const started = Date.now();
  await requests.settled(100);
  expect(Date.now() - started).toBeLessThan(2_000);
});

test("settled also waits for work that running work starts", async () => {
  const requests = new InFlight();
  let later = false;
  void requests.track(
    (async () => {
      await new Promise((done) => setTimeout(done, 20));
      void requests.track(
        new Promise<void>((done) =>
          setTimeout(() => {
            later = true;
            done();
          }, 50),
        ),
      );
    })(),
  );
  await requests.settled(5_000);
  expect(later).toBe(true);
});
