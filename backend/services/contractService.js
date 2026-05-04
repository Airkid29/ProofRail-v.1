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

/**
 * Release payment when AI validates
 * @param {number} chainTaskId - Task ID on chain
 * @param {number} score - AI score (0-100)
 * @returns {string} txHash
 */
async function releasePayment(chainTaskId, score) {
  const c = getContract();
  if (!c) { 
    console.log(`[MOCK] release(taskId=${chainTaskId}, score=${score})`); 
    return "0xMOCK_" + Date.now(); 
  }
  try {
    console.log(`[Contract] Calling validateAndRelease(${chainTaskId}, ${score})...`);
    const tx = await c.validateAndRelease(chainTaskId, score, { gasLimit: 200000 });
    console.log(`[Contract] Tx hash: ${tx.hash}`);
    const receipt = await tx.wait();
    console.log(`[Contract] Payment released successfully for task #${chainTaskId}`);
    return receipt.hash;
  } catch (err) {
    console.error(`[Contract] releasePayment failed:`, err.message);
    throw new Error(`Failed to release payment: ${err.message}`);
  }
}

/**
 * Reject task and update reputation
 */
async function rejectOnChain(chainTaskId, score, reason) {
  const c = getContract();
  if (!c) { 
    console.log(`[MOCK] reject(taskId=${chainTaskId}, score=${score})`); 
    return "0xMOCK_" + Date.now(); 
  }
  try {
    console.log(`[Contract] Calling rejectTask(${chainTaskId}, ${score})...`);
    const tx = await c.rejectTask(chainTaskId, score, reason, { gasLimit: 150000 });
    const receipt = await tx.wait();
    console.log(`[Contract] Task rejected successfully`);
    return receipt.hash;
  } catch (err) {
    console.error(`[Contract] rejectOnChain failed:`, err.message);
    throw new Error(`Failed to reject task: ${err.message}`);
  }
}

/**
 * Request revision from contributor
 */
async function requestRevisionOnChain(chainTaskId, feedback) {
  const c = getContract();
  if (!c) { 
    console.log(`[MOCK] revision(taskId=${chainTaskId})`); 
    return "0xMOCK_" + Date.now(); 
  }
  try {
    console.log(`[Contract] Calling requestRevision(${chainTaskId})...`);
    const tx = await c.requestRevision(chainTaskId, feedback, { gasLimit: 150000 });
    const receipt = await tx.wait();
    console.log(`[Contract] Revision requested successfully`);
    return receipt.hash;
  } catch (err) {
    console.error(`[Contract] requestRevisionOnChain failed:`, err.message);
    throw new Error(`Failed to request revision: ${err.message}`);
  }
}

/**
 * Get reputation for address
 */
async function getReputationOnChain(address) {
  const c = getContract();
  if (!c) return null;
  try {
    const rep = await c.getReputation(address);
    return {
      tasksCompleted:  Number(rep.tasksCompleted),
      tasksRejected:   Number(rep.tasksRejected),
      totalEarned:     ethers.formatEther(rep.totalEarned),
      reputationScore: Number(rep.reputationScore),
    };
  } catch (err) {
    console.error(`[Contract] getReputationOnChain failed:`, err.message);
    return null;
  }
}

module.exports = { releasePayment, rejectOnChain, requestRevisionOnChain, getReputationOnChain };