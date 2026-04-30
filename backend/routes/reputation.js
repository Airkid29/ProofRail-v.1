const express = require("express");
const router  = express.Router();
const { queryOne, query } = require("../db");
const { getReputationOnChain } = require("../services/contractService");

router.get("/:address", async (req, res) => {
  const address = req.params.address.toLowerCase();
  const local   = queryOne("SELECT * FROM reputation WHERE address = ?", [address]);

  let onchain = null;
  try { onchain = await getReputationOnChain(address); } catch {}

  const history = query(
    `SELECT t.title, t.reward_wei, s.ai_score, s.verified_at
     FROM submissions s JOIN tasks t ON s.task_id = t.id
     WHERE s.contributor_address = ? AND s.status = 'approved'
     ORDER BY s.verified_at DESC LIMIT 20`,
    [address]
  );

  res.json({
    success: true,
    data: {
      address,
      local:   local || { tasks_completed:0, tasks_rejected:0, reputation_score:0 },
      onchain: onchain || null,
      history
    }
  });
});

module.exports = router;