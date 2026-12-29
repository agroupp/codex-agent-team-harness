// This project's test runner prints a TAP summary.
export const project = {
  test: ["node", "--test", "--test-reporter=tap"],
  ranTests: output => /^# pass [1-9]\d*$/m.test(output),
  editable: ["bin", "src", "fixtures", "test"],
  maxVerificationRetries: 2
};
