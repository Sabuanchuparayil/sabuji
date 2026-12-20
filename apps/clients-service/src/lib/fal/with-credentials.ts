import { fal } from "@fal-ai/client";

let falLock: Promise<void> = Promise.resolve();

/** Serialize fal.config + subscribe so concurrent requests do not swap credentials. */
export const withFalCredentials = async <T>(
  apiKey: string,
  run: () => Promise<T>,
): Promise<T> => {
  let release!: () => void;
  const slot = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = falLock;
  falLock = previous.then(() => slot);
  await previous;
  try {
    fal.config({ credentials: apiKey });
    return await run();
  } finally {
    release();
  }
};