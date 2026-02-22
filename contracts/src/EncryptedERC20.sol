// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, InEuint128, euint128, ebool, Common} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract EncryptedERC20 is Ownable {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;

    mapping(address => euint128) private _balances;
    mapping(address => mapping(address => euint128)) private _allowances;
    euint128 private _totalSupply;

    // Contracts authorized to call handleTransfer (ShadowSwap, ShadowTransfer)
    mapping(address => bool) public authorizedOperators;

    event EncTransfer(address indexed from, address indexed to);
    event EncApproval(address indexed owner, address indexed spender);

    modifier onlyOperator() {
        require(authorizedOperators[msg.sender], "Not authorized operator");
        _;
    }

    constructor(string memory _name, string memory _symbol) Ownable(msg.sender) {
        name = _name;
        symbol = _symbol;
    }

    function setOperator(address operator, bool authorized) external onlyOwner {
        authorizedOperators[operator] = authorized;
    }

    function mint(address to, InEuint128 calldata encAmount) external onlyOwner {
        euint128 amount = FHE.asEuint128(encAmount);
        _mint(to, amount);
    }

    function transferEncrypted(address to, InEuint128 calldata encAmount) external {
        require(to != address(0), "Transfer to zero address");
        euint128 amount = FHE.asEuint128(encAmount);
        _transfer(msg.sender, to, amount);
    }

    function approveEncrypted(address spender, InEuint128 calldata encValue) external {
        require(spender != address(0), "Approve to zero address");
        euint128 value = FHE.asEuint128(encValue);

        _allowances[msg.sender][spender] = value;
        FHE.allowThis(_allowances[msg.sender][spender]);
        FHE.allow(_allowances[msg.sender][spender], msg.sender);
        FHE.allow(_allowances[msg.sender][spender], spender);

        emit EncApproval(msg.sender, spender);
    }

    function transferFromEncrypted(
        address from,
        address to,
        InEuint128 calldata encAmount
    ) external {
        require(to != address(0), "Transfer to zero address");
        euint128 amount = FHE.asEuint128(encAmount);

        // Check allowance >= amount, if not set amount to 0
        ebool hasAllowance = FHE.gte(_allowances[from][msg.sender], amount);
        euint128 transferAmount = FHE.select(hasAllowance, amount, FHE.asEuint128(0));

        // Decrease allowance
        _allowances[from][msg.sender] = FHE.sub(_allowances[from][msg.sender], transferAmount);
        FHE.allowThis(_allowances[from][msg.sender]);
        FHE.allow(_allowances[from][msg.sender], from);
        FHE.allow(_allowances[from][msg.sender], msg.sender);

        _transfer(from, to, transferAmount);
    }

    /// @notice Handle-based transfer for authorized operators (ShadowSwap, ShadowTransfer).
    /// Allows contracts that already hold an encrypted handle to move tokens
    /// without needing to construct an InEuint128 on-chain.
    function handleTransfer(address from, address to, euint128 amount) external onlyOperator {
        _transfer(from, to, amount);
    }

    /// @notice Handle-based mint for authorized operators.
    function handleMint(address to, euint128 amount) external onlyOperator {
        _mint(to, amount);
    }

    /// @notice Handle-based burn for authorized operators.
    function handleBurn(address from, euint128 amount) external onlyOperator {
        _burn(from, amount);
    }

    function balanceOfEncrypted(address account) external view returns (euint128) {
        return _balances[account];
    }

    function totalSupplyEncrypted() external view returns (euint128) {
        return _totalSupply;
    }

    function allowanceEncrypted(address owner_, address spender) external view returns (euint128) {
        return _allowances[owner_][spender];
    }

    // ─── Compliance Proofs ───────────────────────────────────────────

    /// @notice Stored proof handles: user => threshold => ebool handle.
    /// Allows trustless verification by third parties via getVerifiedProof().
    mapping(address => mapping(uint256 => ebool)) private _proofHandles;

    /// @notice Prove balance >= threshold without revealing the actual balance.
    /// Returns encrypted boolean. Caller can decrypt to get on-chain proof.
    /// The proof is stored on-chain so third-party contracts can verify it
    /// trustlessly via getVerifiedProof().
    /// @param threshold The plaintext threshold to prove against
    /// @return result Encrypted boolean: true if balance >= threshold
    function proveBalanceAbove(uint256 threshold) external returns (ebool) {
        euint128 encThreshold = FHE.asEuint128(threshold);
        ebool result = FHE.gte(_balances[msg.sender], encThreshold);

        // Store for trustless third-party verification
        _proofHandles[msg.sender][threshold] = result;

        FHE.allowSender(result);
        FHE.allowThis(result);
        FHE.decrypt(result);

        return result;
    }

    /// @notice Get the decrypted proof result (call after proveBalanceAbove).
    /// @param proofHandle The ebool handle from proveBalanceAbove
    /// @return proved Whether the balance meets the threshold
    /// @return ready Whether the decryption is complete
    function getProofResult(ebool proofHandle) external view returns (bool proved, bool ready) {
        return FHE.getDecryptResultSafe(proofHandle);
    }

    /// @notice Trustless proof verification — anyone can call this to check
    /// if a user has proved their balance is above a threshold.
    /// @param user The address that generated the proof
    /// @param threshold The threshold that was proved against
    /// @return proved Whether the balance meets the threshold
    /// @return ready Whether the decryption is complete
    function getVerifiedProof(address user, uint256 threshold) external view returns (bool proved, bool ready) {
        ebool handle = _proofHandles[user][threshold];
        require(ebool.unwrap(handle) != 0, "No proof exists");
        return FHE.getDecryptResultSafe(handle);
    }

    function _mint(address to, euint128 amount) internal {
        _totalSupply = FHE.add(_totalSupply, amount);
        FHE.allowThis(_totalSupply);

        _balances[to] = FHE.add(_balances[to], amount);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);

        emit EncTransfer(address(0), to);
    }

    function _burn(address from, euint128 amount) internal {
        ebool hasBalance = FHE.gte(_balances[from], amount);
        euint128 burnAmount = FHE.select(hasBalance, amount, FHE.asEuint128(0));

        _balances[from] = FHE.sub(_balances[from], burnAmount);
        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);

        _totalSupply = FHE.sub(_totalSupply, burnAmount);
        FHE.allowThis(_totalSupply);

        emit EncTransfer(from, address(0));
    }

    function _transfer(address from, address to, euint128 amount) internal {
        // If amount > balance, transfer 0 (silent fail for privacy)
        ebool hasBalance = FHE.gte(_balances[from], amount);
        euint128 transferAmount = FHE.select(hasBalance, amount, FHE.asEuint128(0));

        _balances[from] = FHE.sub(_balances[from], transferAmount);
        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);

        _balances[to] = FHE.add(_balances[to], transferAmount);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);

        // Allow sender and receiver to see transfer amount
        FHE.allow(transferAmount, from);
        FHE.allow(transferAmount, to);
        FHE.allowSender(transferAmount);

        emit EncTransfer(from, to);
    }
}
