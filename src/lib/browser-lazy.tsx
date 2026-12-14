import {
  lazy,
  Suspense,
  useSyncExternalStore,
  type ComponentType,
  type FunctionComponent,
} from "react";
const subscribe = () => () => {};
/** Defer renderer imports until the browser has mounted. */
export function browserLazy<P extends object>(
  load: () => Promise<{ default: FunctionComponent<P> }>,
  options: { fallback?: ComponentType } = {}
) {
  const Component = lazy(load);
  const Fallback = options.fallback;
  return function BrowserComponent(props: P) {
    const mounted = useSyncExternalStore(
      subscribe,
      () => true,
      () => false
    );
    const fallback = Fallback ? <Fallback /> : null;
    return mounted ? (
      <Suspense fallback={fallback}>
        <Component {...props} />
      </Suspense>
    ) : (
      fallback
    );
  };
}
