const { ethers } = require("ethers");
require("dotenv").config();

let contract = null;

function getContract() {
  if (contract) return contract;
  if (!process.env.RPC_URL || !process.env.PRIVATE_KEY || !process.env.CONTRACT_ADDRESS) {
    console.warn("[Contract] Missing env — MOCK mode");
    return null;
  }
  let abi;
  try { abi = require("../contractABI.json").abi; }
  catch { console.warn("[Contract] No ABI — MOCK mode"); return null; }

  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
  const signer   = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, abi, signer);
  return contract;
}

async function releasePayment(chainTaskId, score) {
  const c = getContract();
  if (!c) { console.log(`[MOCK] release(${chainTaskId}, ${score})`); return "0xMOCK_" + Date.now(); }
  const tx = await c.validateAndRelease(chainTaskId, score, { gasLimit: 200000 });
  const r  = await tx.wait();
  return r.hash;
}

async function rejectOnChain(chainTaskId, score, reason) {
  const c = getContract();
  if (!c) { console.log(`[MOCK] reject(${chainTaskId})`); return "0xMOCK_" + Date.now(); }
  const tx = await c.rejectTask(chainTaskId, score, reason, { gasLimit: 150000 });
  const r  = await tx.wait();
  return r.hash;
}

async function requestRevisionOnChain(chainTaskId, feedback) {
  const c = getContract();
  if (!c) { console.log(`[MOCK] revision(${chainTaskId})`); return "0xMOCK_" + Date.now(); }
  const tx = await c.requestRevision(chainTaskId, feedback, { gasLimit: 150000 });
  const r  = await tx.wait();
  return r.hash;
}

async function getReputationOnChain(address) {
  const c = getContract();
  if (!c) return null;
  const rep = await c.getReputation(address);
  return {
    tasksCompleted:  Number(rep.tasksCompleted),
    tasksRejected:   Number(rep.tasksRejected),
    totalEarned:     rep.totalEarned.toString(),
    reputationScore: Number(rep.reputationScore),
  };
}

module.exports = { releasePayment, rejectOnChain, requestRevisionOnChain, getReputationOnChain };