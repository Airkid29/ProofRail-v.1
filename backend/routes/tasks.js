const express = require("express");
const router  = express.Router();
const { query, queryOne, run } = require("../db");
const { verifySubmission }     = require("../services/aiVerifier");
const { releasePayment, rejectOnChain, requestRevisionOnChain } = require("../services/contractService");
const { authenticateToken } = require("../middleware/auth");

/**
 * Validation Helpers
 */
function isValidAddress(addr) {
  return /^0x[a-fA-F0-9]{40}$/.test(addr);
}

function isValidJSON(str) {
  try { JSON.parse(str); return true; } catch { return false; }
}

function sanitize(str, maxLen = 1000) {
  if (typeof str !== "string") return "";
  return str.trim().substring(0, maxLen);
}

/**
 * GET /api/tasks - List tasks with filters
 */
router.get("/", (req, res) => {
  try {
    const { status, category, sponsor, limit = 50, offset = 0 } = req.query;
    
    // Input validation
    const boundedLimit = Math.min(parseInt(limit) || 50, 500);
    const boundedOffset = Math.max(parseInt(offset) || 0, 0);
    
    let sql = "SELECT * FROM tasks WHERE 1=1";
    const params = [];
    
    // Filters
    if (status && ["open", "submitted", "needs_revision", "validated", "rejected"].includes(status)) {
      sql += " AND status = ?";
      params.push(status);
    }
    if (category) {
      sql += " AND category = ?";
      params.push(sanitize(category, 50));
    }
    if (sponsor && isValidAddress(sponsor)) {
      sql += " AND sponsor_address = ?";
      params.push(sponsor.toLowerCase());
    }
    
    sql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(boundedLimit, boundedOffset);
    
    const tasks = query(sql, params);
    res.json({ 
      success: true, 
      data: tasks, 
      count: tasks.length,
      pagination: { limit: boundedLimit, offset: boundedOffset }
    });
  } catch (err) {
    console.error("[Tasks GET]", err.message);
    res.status(500).json({ success: false, error: "Failed to fetch tasks" });
  }
});

/**
 * GET /api/tasks/:id - Get single task with submissions
 */
router.get("/:id", (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    if (!taskId || taskId <= 0) return res.status(400).json({ error: "Invalid task ID" });
    
    const task = queryOne("SELECT * FROM tasks WHERE id = ?", [taskId]);
    if (!task) return res.status(404).json({ success: false, error: "Task not found" });
    
    const submissions = query(
      "SELECT * FROM submissions WHERE task_id = ? ORDER BY submitted_at DESC",
      [taskId]
    );
    
    res.json({ 
      success: true, 
      data: { ...task, submissions },
      submissionCount: submissions.length
    });
  } catch (err) {
    console.error("[Tasks GET/:id]", err.message);
    res.status(500).json({ success: false, error: "Failed to fetch task" });
  }
});

/**
 * POST /api/tasks - Create new task
 */
router.post("/", authenticateToken, (req, res) => {
  try {
    const { sponsor_address, title, description, criteria, reward_wei, deadline, category, chain_task_id } = req.body;
    
    // Validation
    if (!sponsor_address || !isValidAddress(sponsor_address)) 
      return res.status(400).json({ error: "Invalid sponsor_address" });
    if (!title || !sanitize(title, 200).length) 
      return res.status(400).json({ error: "Title required (max 200 chars)" });
    if (!description || !sanitize(description, 2000).length) 
      return res.status(400).json({ error: "Description required (max 2000 chars)" });
    if (!criteria || !sanitize(criteria, 2000).length) 
      return res.status(400).json({ error: "Criteria required (max 2000 chars)" });
    if (!reward_wei || !/^\d+$/.test(reward_wei)) 
      return res.status(400).json({ error: "Invalid reward_wei (must be numeric)" });
    if (!deadline || isNaN(deadline)) 
      return res.status(400).json({ error: "Invalid deadline (must be unix timestamp)" });

    const result = run(
      `INSERT INTO tasks (sponsor_address,title,description,criteria,reward_wei,deadline,category,chain_task_id,status)
       VALUES (?,?,?,?,?,?,?,?,'open')`,
      [
        sponsor_address.toLowerCase(),
        sanitize(title, 200),
        sanitize(description, 2000),
        sanitize(criteria, 2000),
        reward_wei.toString(),
        Number(deadline),
        sanitize(category, 50) || "general",
        chain_task_id || null
      ]
    );
    
    const task = queryOne("SELECT * FROM tasks WHERE id = ?", [result.lastInsertRowid]);
    console.log(`[Tasks POST] Task created #${task.id} by ${sponsor_address}`);
    
    res.status(201).json({ success: true, data: task });
  } catch (err) {
    console.error("[Tasks POST]", err.message);
    res.status(500).json({ success: false, error: "Failed to create task" });
  }
});

/**
 * PATCH /api/tasks/:id/chain - Link task to blockchain
 */
router.patch("/:id/chain", (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    const { chain_task_id } = req.body;
    
    if (!taskId || !chain_task_id || !/^\d+$/.test(chain_task_id)) 
      return res.status(400).json({ error: "Invalid chain_task_id" });
    
    run("UPDATE tasks SET chain_task_id=?, updated_at=unixepoch() WHERE id=?", 
      [Number(chain_task_id), taskId]);
    
    res.json({ success: true, message: "Chain link updated" });
  } catch (err) {
    console.error("[Tasks PATCH /chain]", err.message);
    res.status(500).json({ success: false, error: "Failed to update chain link" });
  }
});

/**
 * PATCH /api/tasks/:id/accept - Accept a task as contributor
 */
router.patch("/:id/accept", authenticateToken, (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    const { contributor_address } = req.body;
    
    if (!taskId || !contributor_address || !isValidAddress(contributor_address))
      return res.status(400).json({ error: "Invalid contributor_address" });
    
    const task = queryOne("SELECT * FROM tasks WHERE id = ?", [taskId]);
    if (!task) 
      return res.status(404).json({ error: "Task not found" });
    if (task.status !== "open")
      return res.status(400).json({ error: `Task is not open (status: ${task.status})` });
    if (task.sponsor_address?.toLowerCase() === contributor_address.toLowerCase())
      return res.status(400).json({ error: "Sponsor cannot accept their own task" });
    
    // Check if already accepted by someone
    if (task.contributor_address && task.contributor_address !== contributor_address)
      return res.status(400).json({ error: "Task already accepted by another contributor" });
    
    // Update task with contributor and mark as in-progress
    run(
      "UPDATE tasks SET contributor_address=?, status='inprogress', updated_at=unixepoch() WHERE id=?",
      [contributor_address.toLowerCase(), taskId]
    );
    
    const updated = queryOne("SELECT * FROM tasks WHERE id = ?", [taskId]);
    console.log(`[Tasks PATCH /accept] Task #${taskId} accepted by ${contributor_address}`);
    
    res.json({ success: true, data: updated, message: "Task accepted successfully" });
  } catch (err) {
    console.error("[Tasks PATCH /accept]", err.message);
    res.status(500).json({ success: false, error: "Failed to accept task" });
  }
});

/**
 * POST /api/tasks/:id/submit - Submit deliverable
 */
router.post("/:id/submit", authenticateToken, async (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    const { contributor_address, content } = req.body;
    
    if (!taskId || !contributor_address || !isValidAddress(contributor_address)) 
      return res.status(400).json({ error: "Invalid contributor_address" });
    if (!content || !sanitize(content, 5000).length) 
      return res.status(400).json({ error: "Content required (max 5000 chars)" });

    const task = queryOne("SELECT * FROM tasks WHERE id = ?", [taskId]);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (!["open", "needs_revision"].includes(task.status))
      return res.status(400).json({ error: `Cannot submit: task is ${task.status}` });

    const subResult = run(
      `INSERT INTO submissions (task_id, contributor_address, content, status) 
       VALUES (?,?,?,'pending')`,
      [taskId, contributor_address.toLowerCase(), sanitize(content, 5000)]
    );
    
    run("UPDATE tasks SET status='submitted', updated_at=unixepoch() WHERE id=?", [taskId]);
    
    const submissionId = subResult.lastInsertRowid;
    console.log(`[Submit] Submission #${submissionId} for task #${taskId}`);
    
    // Trigger AI verification async
    triggerAiVerification(task, submissionId, content).catch(err => 
      console.error("[AI Verification]", err.message)
    );

    const submission = queryOne("SELECT * FROM submissions WHERE id = ?", [submissionId]);
    res.status(201).json({ 
      success: true, 
      data: submission, 
      message: "Submission received, AI verification in progress..." 
    });
  } catch (err) {
    console.error("[Submit]", err.message);
    res.status(500).json({ success: false, error: "Failed to submit" });
  }
});

/**
 * GET /api/tasks/:id/verify - Get verification result
 */
router.get("/:id/verify", (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    if (!taskId) return res.status(400).json({ error: "Invalid task ID" });
    
    const sub = queryOne(
      "SELECT * FROM submissions WHERE task_id=? ORDER BY submitted_at DESC LIMIT 1",
      [taskId]
    );
    
    if (!sub) return res.status(404).json({ error: "No submission found" });
    res.json({ success: true, data: sub, verified: !!sub.ai_decision });
  } catch (err) {
    console.error("[Verify]", err.message);
    res.status(500).json({ success: false, error: "Failed to fetch verification" });
  }
});

/**
 * POST /api/tasks/:id/release - Release payment onchain
 */
router.post("/:id/release", authenticateToken, async (req, res) => {
  try {
    const taskId = parseInt(req.params.id);
    if (!taskId) return res.status(400).json({ error: "Invalid task ID" });
    
    const task = queryOne("SELECT * FROM tasks WHERE id = ?", [taskId]);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (!task.chain_task_id) 
      return res.status(400).json({ error: "Task not linked to blockchain" });

    const txHash = await releasePayment(task.chain_task_id, req.body.score || 80);
    run("UPDATE tasks SET status='validated', updated_at=unixepoch() WHERE id=?", [taskId]);
    
    console.log(`[Release] Payment released for task #${taskId}, tx: ${txHash}`);
    
    res.json({ success: true, txHash, message: "Payment released" });
  } catch (err) {
    console.error("[Release]", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

async function triggerAiVerification(task, submissionId, content) {
  try {
    console.log(`[AI] Starting verification for submission #${submissionId}, task #${task.id}`);
    
    const result = await verifySubmission({
      taskTitle:    task.title,
      taskDesc:     task.description,
      taskCriteria: task.criteria,
      submission:   content
    });

    console.log(`[AI] Verification complete — score=${result.score}, decision=${result.decision}`);

    const submission = queryOne("SELECT * FROM submissions WHERE id = ?", [submissionId]);

    // Update submission with AI results
    run(
      `UPDATE submissions SET
        ai_score=?, ai_decision=?, ai_explanation=?, ai_suggestions=?,
        status=?, verified_at=unixepoch()
       WHERE id=?`,
      [result.score, result.decision, result.explanation, result.suggestions || "",
       result.decision === "validated" ? "approved" :
       result.decision === "needs_revision" ? "revision" : "rejected",
       submissionId]
    );

    // Handle decision and trigger onchain actions
    if (result.decision === "validated") {
      console.log(`[AI] Task VALIDATED - releasing payment...`);
      
      // Update local reputation
      if (submission?.contributor_address) {
        const earnedWei = task.reward_wei || "0";
        const rep = queryOne("SELECT * FROM reputation WHERE address = ?", [submission.contributor_address]);
        if (rep) {
          run(
            `UPDATE reputation SET tasks_completed=?, total_earned_wei=?, reputation_score=?, last_updated=unixepoch()
             WHERE address=?`,
            [rep.tasks_completed + 1, (BigInt(rep.total_earned_wei || '0') + BigInt(earnedWei)).toString(), 
             Math.min(1000, (rep.tasks_completed + 1) * 100), submission.contributor_address]
          );
        } else {
          run(
            `INSERT INTO reputation (address, tasks_completed, total_earned_wei, reputation_score) VALUES (?, 1, ?, 100)`,
            [submission.contributor_address, earnedWei]
          );
        }
      }
      
      if (task.chain_task_id) {
        try {
          const txHash = await releasePayment(task.chain_task_id, result.score);
          console.log(`[AI] Payment released - tx: ${txHash}`);
        } catch (err) {
          console.error(`[AI] Payment release failed:`, err.message);
          run("UPDATE submissions SET status='payment_failed' WHERE id=?", [submissionId]);
        }
      } else {
        console.warn(`[AI] No chain_task_id for task #${task.id} - payment cannot be released`);
      }
      run("UPDATE tasks SET status='validated', updated_at=unixepoch() WHERE id=?", [task.id]);
    } else if (result.decision === "needs_revision") {
      console.log(`[AI] Task needs REVISION`);
      run("UPDATE tasks SET status='needs_revision', updated_at=unixepoch() WHERE id=?", [task.id]);
    } else if (result.decision === "rejected") {
      console.log(`[AI] Task REJECTED`);
      
      // Update local reputation
      if (submission?.contributor_address) {
        const rep = queryOne("SELECT * FROM reputation WHERE address = ?", [submission.contributor_address]);
        if (rep) {
          run(
            `UPDATE reputation SET tasks_rejected=?, reputation_score=?, last_updated=unixepoch()
             WHERE address=?`,
            [rep.tasks_rejected + 1, Math.max(0, (rep.tasks_completed * 100 - (rep.tasks_rejected + 1) * 30)), submission.contributor_address]
          );
        } else {
          run(
            `INSERT INTO reputation (address, tasks_rejected, tasks_completed, reputation_score) VALUES (?, 1, 0, 0)`,
            [submission.contributor_address]
          );
        }
      }
      
      if (task.chain_task_id) {
        try {
          const txHash = await rejectOnChain(task.chain_task_id, result.score, result.explanation);
          console.log(`[AI] Rejection recorded - tx: ${txHash}`);
        } catch (err) {
          console.error(`[AI] Rejection recording failed:`, err.message);
        }
      }
      run("UPDATE tasks SET status='rejected', updated_at=unixepoch() WHERE id=?", [task.id]);
    }

    console.log(`[AI] Verification completed successfully for submission #${submissionId}`);
  } catch (err) {
    console.error(`[AI] Verification error for submission #${submissionId}:`, err.message);
    run("UPDATE submissions SET status='error' WHERE id=?", [submissionId]);
  }
}

module.exports = router;

module.exports = router;