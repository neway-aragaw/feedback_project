const { randomUUID } = require('node:crypto');

// In-memory storage with the same interface as the DynamoDB repo. Used by tests.
function createMemoryRepo({ failPing = false } = {}) {
  const items = [];
  return {
    async ping() {
      if (failPing) throw new Error('database unavailable');
    },
    async create(data) {
      const item = { id: randomUUID(), ...data, createdAt: new Date().toISOString() };
      items.push(item);
      return item;
    },
    async list() {
      return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
  };
}

module.exports = { createMemoryRepo };
