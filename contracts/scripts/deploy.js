const hre = require("hardhat");
const fs  = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Deploying ProofRail to", hre.network.name, "...");
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const ProofRail = await hre.ethers.getContractFactory("ProofRail");
  const contract  = await ProofRail.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("✅ ProofRail deployed at:", address);
  console.log("🔗", `https://sepolia.etherscan.io/address/${address}`);

  // Lire l'ABI compilé
  const artifact = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../artifacts/contracts/ProofRail.sol/ProofRail.json"),
      "utf8"
    )
  );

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