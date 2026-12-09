/** Child process for emsNemsisValidate.mjs: runs one check, replies, exits (frees the XML engines' memory). */
import { validateNemsisXmlInProcess } from "./emsNemsisValidateCore.mjs";

process.once("message", async (job) => {
  let reply;
  try {
    reply = { ok: true, result: await validateNemsisXmlInProcess(job.xml, job.options) };
  } catch (error) {
    reply = { ok: false, message: String(error?.message ?? error) };
  }
  process.send(reply, () => process.exit(0));
});
