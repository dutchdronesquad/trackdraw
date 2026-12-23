// The same deterministic planner serves live playback and random access.
// Yield only between complete units of work. A seek can finish the job inline.
export function lapWork<T>(steps: Generator<void, T>) {
  let result: IteratorResult<void, T> | undefined;
  function advance(until: number) {
    while (!result?.done && performance.now() < until) result = steps.next();
    return !!result?.done;
  }
  function finish() {
    while (!result?.done) result = steps.next();
    return result.value;
  }
  return { advance, finish };
}
