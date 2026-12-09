/**
 * Checks NEMSIS 3.5.1 XML: XSD, national Schematron, Illinois Schematron (see emsNemsisValidateCore.mjs).
 *
 * Each check runs in a short-lived child process, one at a time. The Schematron engine holds about 100 MB per rule
 * file while it runs; a child process gives that memory back as soon as the check ends, so the web server stays small.
 *
 * validateNemsisXml(xml, { dataset: "EMS" | "DEM" | "State", illinois?: boolean, pretest?: boolean })
 *   -> { valid, issues: [{ level, source, element, message, location }], skipped, counts }
 */
import { fork } from "node:child_process";

const WORKER = new URL("./emsNemsisValidateWorker.mjs", import.meta.url).pathname;
const TIMEOUT_MS = 90_000;

let queue = Promise.resolve();

function runInChild(xml, options) {
  return new Promise((resolve, reject) => {
    const child = fork(WORKER, [], { stdio: ["ignore", "ignore", "inherit", "ipc"] });
    let settled = false;
    const finish = (action) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.removeAllListeners();
      if (child.connected) child.disconnect();
      child.kill();
      action();
    };
    const timer = setTimeout(() => finish(() => reject(new Error("The NEMSIS check took too long and was stopped."))), TIMEOUT_MS);
    child.once("message", (reply) =>
      finish(() => (reply?.ok ? resolve(reply.result) : reject(new Error(reply?.message || "The NEMSIS check failed.")))),
    );
    child.once("error", (error) => finish(() => reject(error)));
    child.once("exit", () => finish(() => reject(new Error("The NEMSIS check stopped unexpectedly."))));
    child.send({ xml, options });
  });
}

export function validateNemsisXml(xml, options = {}) {
  const run = queue.then(
    () => runInChild(xml, options),
    () => runInChild(xml, options),
  );
  queue = run.catch(() => undefined);
  return run;
}
