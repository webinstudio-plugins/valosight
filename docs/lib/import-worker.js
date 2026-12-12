import { createValGridStreamParser, parseValGridOrMatchJson } from "./val-grid-parser.js";

async function consume(input, parser, supplement) {
  const blob = typeof input === "string" ? new Blob([input]) : input;
  const reader = blob.stream().pipeThrough(new TextDecoderStream()).getReader();
  let tail = "", lines = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const parts = (tail + value).split("\n");
    tail = parts.pop();
    for (const part of parts) {
      parser.parseLine(part, supplement);
      if (++lines % 5000 === 0) postMessage({ progress:lines, supplement });
    }
  }
  if (tail) parser.parseLine(tail, supplement);
}
const content = input => typeof input === "string" ? input : input.text();

self.onmessage = async ({data}) => {
  try {
    const {raw,supp,target} = data;
    if (typeof raw === "string" || /\.json$/i.test(raw.name)) {
      postMessage({ pack:parseValGridOrMatchJson(await content(raw),await content(supp),target) });
      return;
    }
    const parser = createValGridStreamParser();
    if (supp) await consume(supp,parser,true);
    await consume(raw,parser,false);
    postMessage({ pack:parser.finalize(target) });
  } catch (error) {
    postMessage({ error:error.message || "Unable to decode this file." });
  }
};
