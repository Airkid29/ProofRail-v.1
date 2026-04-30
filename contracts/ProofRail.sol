// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ProofRail {

    enum TaskStatus {
        Open,           // 0
        InProgress,     // 1
        Submitted,      // 2
        Validated,      // 3
        Rejected,       // 4
        NeedsRevision,  // 5
        Refunded        // 6
    }

    struct Task {
        uint256 id;
        address sponsor;
        address contributor;
        string  title;
        string  descriptionHash;
        string  criteria;
        uint256 reward;
        uint256 deadline;
        TaskStatus status;
        string  submissionHash;
        uint8   aiScore;
        uint256 createdAt;
        uint256 completedAt;
    }

    struct ReputationRecord {
        uint256 tasksCompleted;
        uint256 tasksRejected;
        uint256 totalEarned;
        uint256 reputationScore;
        uint256 lastUpdated;
    }

    uint256 private _taskCounter;
    address public  owner;
    uint8   public  minAiScore = 60;
    uint256 public  platformFee = 25; // 0.25% en basis points

    mapping(uint256 => Task)             public tasks;
    mapping(address => ReputationRecord) public reputation;
    mapping(address => uint256[])        private sponsorTasks;
    mapping(address => uint256[])        private contributorTasks;

    event TaskCreated(uint256 indexed taskId, address indexed sponsor, string title, uint256 reward, uint256 deadline);
    event TaskAccepted(uint256 indexed taskId, address indexed contributor);
    event ProofSubmitted(uint256 indexed taskId, address indexed contributor, string submissionHash);
    event TaskValidated(uint256 indexed taskId, address indexed contributor, uint8 aiScore, uint256 reward);
    event TaskRejected(uint256 indexed taskId, address indexed contributor, uint8 aiScore, string reason);
    event TaskNeedsRevision(uint256 indexed taskId, string feedback);
    event ReputationUpdated(address indexed contributor, uint256 newScore, uint256 tasksCompleted);
    event FundsRefunded(uint256 indexed taskId, address indexed sponsor, uint256 amount);

    modifier onlyOwner() { require(msg.sender == owner, "ProofRail: not owner"); _; }
    modifier taskExists(uint256 id) { require(id > 0 && id <= _taskCounter, "ProofRail: not found"); _; }
    modifier onlySponsor(uint256 id) { require(tasks[id].sponsor == msg.sender, "ProofRail: not sponsor"); _; }
    modifier onlyContributor(uint256 id) { require(tasks[id].contributor == msg.sender, "ProofRail: not contributor"); _; }

    constructor() {
        owner = msg.sender;
    }

    function createTask(
        string calldata title,
        string calldata descriptionHash,
        string calldata criteria,
        uint256 deadline
    ) external payable returns (uint256) {
        require(msg.value > 0,              "ProofRail: reward required");
        require(deadline > block.timestamp, "ProofRail: deadline must be future");
        require(bytes(title).length > 0,    "ProofRail: title required");
        require(bytes(criteria).length > 0, "ProofRail: criteria required");

        _taskCounter++;
        uint256 taskId = _taskCounter;

        tasks[taskId] = Task({
            id:              taskId,
            sponsor:         msg.sender,
            contributor:     address(0),
            title:           title,
            descriptionHash: descriptionHash,
            criteria:        criteria,
            reward:          msg.value,
            deadline:        deadline,
            status:          TaskStatus.Open,
            submissionHash:  "",
            aiScore:         0,
            createdAt:       block.timestamp,
            completedAt:     0
        });

        sponsorTasks[msg.sender].push(taskId);
        emit TaskCreated(taskId, msg.sender, title, msg.value, deadline);
        return taskId;
    }

    function acceptTask(uint256 taskId) external taskExists(taskId) {
        Task storage task = tasks[taskId];
        require(task.status == TaskStatus.Open,   "ProofRail: not open");
        require(task.sponsor != msg.sender,        "ProofRail: sponsor cannot contribute");
        require(block.timestamp < task.deadline,   "ProofRail: expired");

        task.contributor = msg.sender;
        task.status      = TaskStatus.InProgress;
        contributorTasks[msg.sender].push(taskId);
        emit TaskAccepted(taskId, msg.sender);
    }

    function submitProof(uint256 taskId, string calldata submissionHash)
        external taskExists(taskId) onlyContributor(taskId)
    {
        Task storage task = tasks[taskId];
        require(
            task.status == TaskStatus.InProgress ||
            task.status == TaskStatus.NeedsRevision,
            "ProofRail: cannot submit"
        );
        require(block.timestamp < task.deadline,        "ProofRail: deadline passed");
        require(bytes(submissionHash).length > 0,       "ProofRail: empty submission");

        task.submissionHash = submissionHash;
        task.status         = TaskStatus.Submitted;
        emit ProofSubmitted(taskId, msg.sender, submissionHash);
    }

    function validateAndRelease(uint256 taskId, uint8 score)
        external taskExists(taskId)
    {
        Task storage task = tasks[taskId];
        require(msg.sender == owner || msg.sender == task.sponsor, "ProofRail: unauthorized");
        require(task.status == TaskStatus.Submitted, "ProofRail: not submitted");
        require(score >= minAiScore,                 "ProofRail: score below threshold");

        task.status      = TaskStatus.Validated;
        task.aiScore     = score;
        task.completedAt = block.timestamp;

        uint256 fee    = (task.reward * platformFee) / 10000;
        uint256 payout = task.reward - fee;

        _updateReputation(task.contributor, true, payout);

        (bool sent,) = task.contributor.call{value: payout}("");
        require(sent, "ProofRail: transfer failed");
        if (fee > 0) {
            (bool feeSent,) = owner.call{value: fee}("");
            require(feeSent, "ProofRail: fee failed");
        }

        emit TaskValidated(taskId, task.contributor, score, payout);
    }

    function rejectTask(uint256 taskId, uint8 score, string calldata reason)
        external taskExists(taskId)
    {
        Task storage task = tasks[taskId];
        require(msg.sender == owner || msg.sender == task.sponsor, "ProofRail: unauthorized");
        require(task.status == TaskStatus.Submitted, "ProofRail: not submitted");

        task.status  = TaskStatus.Rejected;
        task.aiScore = score;
        _updateReputation(task.contributor, false, 0);
        emit TaskRejected(taskId, task.contributor, score, reason);
    }

    function requestRevision(uint256 taskId, string calldata feedback)
        external taskExists(taskId)
    {
        Task storage task = tasks[taskId];
        require(msg.sender == owner || msg.sender == task.sponsor, "ProofRail: unauthorized");
        require(task.status == TaskStatus.Submitted, "ProofRail: not submitted");
        task.status = TaskStatus.NeedsRevision;
        emit TaskNeedsRevision(taskId, feedback);
    }

    function refundSponsor(uint256 taskId) external taskExists(taskId) onlySponsor(taskId) {
        Task storage task = tasks[taskId];
        require(
            task.status == TaskStatus.Open || task.status == TaskStatus.InProgress,
            "ProofRail: cannot refund"
        );
        require(block.timestamp > task.deadline, "ProofRail: deadline not passed");

        uint256 amount = task.reward;
        task.reward    = 0;
        task.status    = TaskStatus.Refunded;

        (bool sent,) = task.sponsor.call{value: amount}("");
        require(sent, "ProofRail: refund failed");
        emit FundsRefunded(taskId, task.sponsor, amount);
    }

    function _updateReputation(address contributor, bool success, uint256 earned) internal {
        ReputationRecord storage rep = reputation[contributor];
        if (success) { rep.tasksCompleted++; rep.totalEarned += earned; }
        else         { rep.tasksRejected++; }
        rep.lastUpdated = block.timestamp;

        uint256 raw     = rep.tasksCompleted * 100;
        uint256 penalty = rep.tasksRejected  * 30;
        rep.reputationScore = raw > penalty
            ? (raw - penalty > 1000 ? 1000 : raw - penalty)
            : 0;

        emit ReputationUpdated(contributor, rep.reputationScore, rep.tasksCompleted);
    }

    function getTask(uint256 taskId) external view taskExists(taskId) returns (Task memory) {
        return tasks[taskId];
    }
    function getReputation(address contributor) external view returns (ReputationRecord memory) {
        return reputation[contributor];
    }
    function getSponsorTasks(address sponsor) external view returns (uint256[] memory) {
        return sponsorTasks[sponsor];
    }
    function getContributorTasks(address contributor) external view returns (uint256[] memory) {
        return contributorTasks[contributor];
    }
    function totalTasks() external view returns (uint256) { return _taskCounter; }

    function setMinAiScore(uint8 s) external onlyOwner { require(s <= 100); minAiScore = s; }
    function setPlatformFee(uint256 f) external onlyOwner { require(f <= 500); platformFee = f; }

    receive() external payable {}
}