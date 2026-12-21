import fs from "node:fs";
const read = (name) => {
  const { abi, bytecode } = JSON.parse(
    fs.readFileSync("out/" + name + ".sol/" + name + ".json"),
  );
  return { abi, bytecode: bytecode.object };
};
const [engine, feed] = JSON.parse(fs.readFileSync("contracts.json"));
fs.writeFileSync(
  "web/contracts.json",
  JSON.stringify({ engine: read(engine), feed: read(feed) }),
);
