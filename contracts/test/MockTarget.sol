// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract MockTarget {
    uint256 public value;
    string public message;

    event ValueSet(uint256 newValue);
    event MessageSet(string newMessage);

    function setValue(uint256 _value) external payable {
        value = _value;
        emit ValueSet(_value);
    }

    function setMessage(string calldata _message) external {
        message = _message;
        emit MessageSet(_message);
    }

    function willRevert() external pure {
        revert("Target execution forced failure");
    }

    receive() external payable {}
}
