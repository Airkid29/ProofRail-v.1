import hh from "hardhat";
import { ethers } from "ethers";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const targetNetwork = process.env.HARDHAT_NETWORK || "default";
  console.log("🚀 Deploying ProofRail to", targetNetwork, "...");

  const connection = await hh.network.connect(targetNetwork);
  const provider = new ethers.BrowserProvider(connection.provider);
  const signer = await provider.getSigner();
  console.log("Deployer:", await signer.getAddress());

  const artifact = await hh.artifacts.readArtifact("ProofRail");
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("✅ ProofRail deployed at:", address);
  console.log("🔗", `https://sepolia.etherscan.io/address/${address}`);

  const abiFile = JSON.stringify({ address, abi: artifact.abi }, null, 2);

  // Sauvegarder pour frontend et backend
  const frontendPath = path.join(__dirname, "../../frontend/src/utils/contractABI.json");
  const backendPath  = path.join(__dirname, "../../backend/contractABI.json");

  fs.mkdirSync(path.dirname(frontendPath), { recursive: true });
  fs.mkdirSync(path.dirname(backendPath),  { recursive: true });
  fs.writeFileSync(frontendPath, abiFile);
  fs.writeFileSync(backendPath,  abiFile);

  console.log("\n📌 Mets à jour tes .env :");
  console.log(`   CONTRACT_ADDRESS=${address}`);
  console.log(`   NEXT_PUBLIC_CONTRACT_ADDRESS=${address}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });