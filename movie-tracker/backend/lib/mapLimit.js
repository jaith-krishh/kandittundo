// Runs fn over items, at most `limit` at a time. A failed item becomes undefined, unless they
// all failed: then something is really wrong and the first error is thrown.
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length).fill(undefined); // no holes: map() would skip them
  const errors = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      try { results[i] = await fn(items[i]); } catch (err) { errors.push(err); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (items.length && errors.length === items.length) throw errors[0];
  return results;
}

module.exports = { mapLimit };
