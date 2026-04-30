const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time }   = require("@nomicfoundation/hardhat-network-helpers");

describe("ProofRail", function () {
  let contract, owner, sponsor, contributor;
  const REWARD  = ethers.parseEther("0.01");
  const ONE_DAY = 86400;

  beforeEach(async () => {
    [owner, sponsor, contributor] = await ethers.getSigners();
    const F = await ethers.getContractFactory("ProofRail");
    contract = await F.deploy();
    await contract.waitForDeployment();
  });

  async function createTask() {
    const deadline = (await time.latest()) + ONE_DAY;
    const tx = await contract.connect(sponsor).createTask(
      "Traduire EN→FR", "Description", "Critères", deadline, { value: REWARD }
    );
    const receipt = await tx.wait();
    const event = receipt.logs
      .map(l => { try { return contract.interface.parseLog(l); } catch { return null; } })
      .find(e => e?.name === "TaskCreated");
    return Number(event.args[0]);
  }

  it("creates task and locks funds", async () => {
    const id   = await createTask();
    const task = await contract.getTask(id);
    expect(task.sponsor).to.equal(sponsor.address);
    expect(task.reward).to.equal(REWARD);
    expect(task.status).to.equal(0);
  });

  it("full happy path: create → accept → submit → validate → pay", async () => {
    const id = await createTask();
    await contract.connect(contributor).acceptTask(id);
    await contract.connect(contributor).submitProof(id, "Mon livrable complet");

    const balBefore = await ethers.provider.getBalance(contributor.address);
    await contract.connect(owner).validateAndRelease(id, 85);
    const balAfter = await ethers.provider.getBalance(contributor.address);

    expect(balAfter).to.be.gt(balBefore);
    expect((await contract.getTask(id)).status).to.equal(3); // Validated
  });

  it("updates onchain reputation", async () => {
    const id = await createTask();
    await contract.connect(contributor).acceptTask(id);
    await contract.connect(contributor).submitProof(id, "Livrable OK");
    await contract.connect(owner).validateAndRelease(id, 90);

    const rep = await contract.getReputation(contributor.address);
    expect(rep.tasksCompleted).to.equal(1);
    expect(rep.reputationScore).to.equal(100);
  });

  it("reverts if score below threshold", async () => {
    const id = await createTask();
    await contract.connect(contributor).acceptTask(id);
    await contract.connect(contributor).submitProof(id, "Livrable partiel");
    await expect(
      contract.connect(owner).validateAndRelease(id, 50)
    ).to.be.revertedWith("ProofRail: score below threshold");
  });

  it("refunds sponsor after deadline", async () => {
    const deadline = (await time.latest()) + 100;
    const tx = await contract.connect(sponsor).createTask(
      "T", "D", "C", deadline, { value: REWARD }
    );
    const receipt = await tx.wait();
    const ev = receipt.logs
      .map(l => { try { return contract.interface.parseLog(l); } catch { return null; } })
      .find(e => e?.name === "TaskCreated");
    const id = Number(ev.args[0]);

    await time.increaseTo(deadline + 1);
    await expect(contract.connect(sponsor).refundSponsor(id)).to.emit(contract, "FundsRefunded");
  });
});