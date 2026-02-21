import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const contractsOut = join(__dirname, "../../contracts/out");
const abisDir = join(__dirname, "../abis");

mkdirSync(abisDir, { recursive: true });

const contracts = ["EncryptedERC20", "ShadowTransfer", "ShadowSwap", "MockERC20", "ShadowVault", "ShadowYieldVault", "ShadowXChain", "ShadowXChainReceiver"];

for (const name of contracts) {
  const artifact = JSON.parse(
    readFileSync(join(contractsOut, `${name}.sol`, `${name}.json`), "utf-8")
  );
  writeFileSync(
    join(abisDir, `${name}.json`),
    JSON.stringify(artifact.abi, null, 2)
  );
  console.log(`Synced ${name} ABI`);
}
