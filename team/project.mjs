// Project policy. Commands are argument arrays, never text from an agent.
export const project = {
  test: ["node", "--test"],
  editable: ["bin/", "src/", "fixtures/", "test/"],
  maxReaders: 3,
  maxRounds: 3,
  maxBuilds: 3,
  maxVerificationRetries: 2
};

if (!Number.isSafeInteger(project.maxVerificationRetries) || project.maxVerificationRetries < 0)
  throw new Error("Expected a nonnegative retry limit.");
