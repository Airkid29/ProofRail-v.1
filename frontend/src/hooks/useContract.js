import { useState, useCallback, useEffect } from "react";
import { ethers } from "ethers";

const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 11155111);
const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS;

const ABI = [
  "function createTask(string,string,string,uint256) payable returns (uint256)",
  "function acceptTask(uint256)",
  "function submitProof(uint256,string)",
  "function getTask(uint256) view returns (tuple(uint256 id,address sponsor,address contributor,string title,string descriptionHash,string criteria,uint256 reward,uint256 deadline,uint8 status,string submissionHash,uint8 aiScore,uint256 createdAt,uint256 completedAt))",
  "function getReputation(address) view returns (tuple(uint256 tasksCompleted,uint256 tasksRejected,uint256 totalEarned,uint256 reputationScore,uint256 lastUpdated))",
  "function totalTasks() view returns (uint256)",
  "event TaskCreated(uint256 indexed,address indexed,string,uint256,uint256)",
  "event TaskValidated(uint256 indexed,address indexed,uint8,uint256)",
  "event ReputationUpdated(address indexed,uint256,uint256)"
];

export function useContract() {
  const [account,  setAccount]  = useState(null);
  const [signer,   setSigner]   = useState(null);
  const [contract, setContract] = useState(null);
  const [chainId,  setChainId]  = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState(null);

  const connect = useCallback(async () => {
    console.log("[useContract] Connect clicked, window.ethereum =", !!window.ethereum);
    if (!window.ethereum) { 
      const err = "MetaMask not found"; 
      console.error("[useContract]", err);
      setError(err); 
      return null; 
    }
    setLoading(true); setError(null);
    try {
      console.log("[useContract] Creating provider...");
      const provider = new ethers.BrowserProvider(window.ethereum);
      console.log("[useContract] Requesting accounts...");
      await provider.send("eth_requestAccounts", []);
      const _signer  = await provider.getSigner();
      const _account = await _signer.getAddress();
      const network  = await provider.getNetwork();
      console.log("[useContract] Connected:", { account: _account, chainId: network.chainId });
      setSigner(_signer); setAccount(_account); setChainId(Number(network.chainId));
      if (CONTRACT_ADDRESS)
        setContract(new ethers.Contract(CONTRACT_ADDRESS, ABI, _signer));
      return _account;
    } catch(e) { 
      console.error("[useContract] Error:", e);
      setError(e.message); 
      return null; 
    }
    finally { setLoading(false); }
  }, []);

  const switchToSepolia = useCallback(async () => {
    if (!window.ethereum) return;
    try {
      await window.ethereum.request({ method:"wallet_switchEthereumChain", params:[{chainId:"0xaa36a7"}] });
    } catch(e) {
      if (e.code === 4902) await window.ethereum.request({
        method:"wallet_addEthereumChain",
        params:[{ chainId:"0xaa36a7", chainName:"Sepolia Testnet",
          nativeCurrency:{name:"ETH",symbol:"ETH",decimals:18},
          rpcUrls:["https://rpc.sepolia.org"],
          blockExplorerUrls:["https://sepolia.etherscan.io"] }]
      });
    }
  }, []);

  const createTask = useCallback(async ({ title, description, criteria, rewardEth, deadlineDate }) => {
    if (!contract) throw new Error("Connect wallet first");
    setLoading(true);
    try {
      const deadline = Math.floor(new Date(deadlineDate).getTime() / 1000);
      const reward   = ethers.parseEther(rewardEth.toString());
      const tx       = await contract.createTask(title, description, criteria, deadline, { value: reward });
      const receipt  = await tx.wait();
      const event    = receipt.logs
        .map(l => { try { return contract.interface.parseLog(l); } catch { return null; } })
        .find(e => e?.name === "TaskCreated");
      return { txHash: receipt.hash, chainTaskId: event ? Number(event.args[0]) : null };
    } finally { setLoading(false); }
  }, [contract]);

  const acceptTask = useCallback(async (chainTaskId) => {
    if (!contract) throw new Error("Connect wallet first");
    setLoading(true);
    try {
      const tx = await contract.acceptTask(chainTaskId, { gasLimit: 150000 });
      await tx.wait(); return tx.hash;
    } finally { setLoading(false); }
  }, [contract]);

  const submitProofOnChain = useCallback(async (chainTaskId, submissionHash) => {
    if (!contract) throw new Error("Connect wallet first");
    setLoading(true);
    try {
      const tx = await contract.submitProof(chainTaskId, submissionHash, { gasLimit: 150000 });
      await tx.wait(); return tx.hash;
    } finally { setLoading(false); }
  }, [contract]);

  const getReputation = useCallback(async (address) => {
    if (!contract) return null;
    try {
      const r = await contract.getReputation(address);
      return {
        tasksCompleted: Number(r.tasksCompleted), tasksRejected: Number(r.tasksRejected),
        totalEarned: ethers.formatEther(r.totalEarned), reputationScore: Number(r.reputationScore)
      };
    } catch { return null; }
  }, [contract]);

  useEffect(() => {
    if (!window.ethereum) return;
    window.ethereum.on("accountsChanged", (a) => a.length ? connect() : setAccount(null));
    window.ethereum.on("chainChanged", () => connect());
  }, [connect]);

  return {
    account, signer, contract, chainId, loading, error,
    isCorrectNetwork: chainId === CHAIN_ID,
    connect, switchToSepolia, createTask, acceptTask, submitProofOnChain, getReputation
  };
}