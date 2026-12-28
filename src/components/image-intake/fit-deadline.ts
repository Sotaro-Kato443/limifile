/** Promise deadline; late fulfilment remains observed and is never promoted to a result. */
export function fitDeadline<T>(
  operation: Promise<T>,
  ms: number,
  late?: (value: T) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject(new Error("deadline exceeded"));
    }, ms);
    operation.then(
      (value) => {
        clearTimeout(timer);
        if (expired) late?.(value);
        else resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
