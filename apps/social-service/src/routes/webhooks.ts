import { Router } from "express";

const router = Router();

/** POST /webhooks/meta — Meta webhook handler (stub) */
router.post("/meta", async (_req, res) => {
  res.status(200).send("OK");
});

/** POST /webhooks/twitter — Twitter webhook (stub) */
router.post("/twitter", async (_req, res) => {
  res.status(200).send("OK");
});

export { router as webhooksRoutes };
